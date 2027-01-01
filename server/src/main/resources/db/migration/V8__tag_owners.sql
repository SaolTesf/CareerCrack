-- A typed tag gets an owner: everybody who has it on a problem keeps a row of their own. The standard tags stay
-- without one, and no row is removed, so every problem keeps tags with the same names.
ALTER TABLE careercrack.tags
    ADD COLUMN user_id BIGINT,
    ADD CONSTRAINT tags_user_id_fkey FOREIGN KEY (user_id) REFERENCES careercrack.users (id) ON DELETE CASCADE;

-- "one row for each name" goes, under whatever name the database gave that rule or a hand-made index
DO $$
DECLARE
    rule name;
    extra regclass;
BEGIN
    FOR rule IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attname = 'name'
        WHERE c.conrelid = 'careercrack.tags'::regclass AND c.contype = 'u' AND c.conkey = ARRAY[a.attnum]
    LOOP
        EXECUTE format('ALTER TABLE careercrack.tags DROP CONSTRAINT %I', rule);
    END LOOP;
    FOR extra IN
        SELECT i.indexrelid
        FROM pg_index i
        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attname = 'name'
        WHERE i.indrelid = 'careercrack.tags'::regclass AND i.indisunique AND NOT i.indisprimary
          AND i.indnkeyatts = 1 AND i.indkey[0] = a.attnum
    LOOP
        EXECUTE format('DROP INDEX %s', extra);
    END LOOP;
END $$;

-- the row goes to one of the users who have it on a problem
UPDATE careercrack.tags t
SET user_id = (SELECT min(p.user_id)
               FROM careercrack.problem_tags pt
               JOIN careercrack.problems p ON p.id = pt.problem_id
               WHERE pt.tag_id = t.id)
WHERE NOT t.is_default;

-- each of the others gets a row of their own
INSERT INTO careercrack.tags (name, user_id)
SELECT DISTINCT t.name, p.user_id
FROM careercrack.tags t
JOIN careercrack.problem_tags pt ON pt.tag_id = t.id
JOIN careercrack.problems p ON p.id = pt.problem_id
WHERE p.user_id <> t.user_id;

UPDATE careercrack.problem_tags pt
SET tag_id = own.id
FROM careercrack.problems p, careercrack.tags shared, careercrack.tags own
WHERE p.id = pt.problem_id
  AND shared.id = pt.tag_id
  AND shared.user_id <> p.user_id
  AND own.user_id = p.user_id
  AND own.name = shared.name;

CREATE UNIQUE INDEX tags_shared_name_key ON careercrack.tags (name) WHERE user_id IS NULL;
CREATE UNIQUE INDEX tags_user_name_key ON careercrack.tags (user_id, name) WHERE user_id IS NOT NULL;
