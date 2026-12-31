-- The standard tags are listed for everybody. A tag that somebody typed is listed only for people who have it on a
-- problem of their own.
ALTER TABLE careercrack.tags
    ADD COLUMN is_default BOOLEAN NOT NULL DEFAULT FALSE;

-- A database from before Flyway never ran the inserts of V1, so a standard tag that is missing is added here.
INSERT INTO careercrack.tags (name)
SELECT standard.name
FROM (VALUES ('Array'), ('String'), ('Hash Table'), ('Dynamic Programming'), ('Math'), ('Sorting'), ('Greedy'),
             ('Depth-First Search'), ('Binary Search'), ('Tree'), ('Graph'), ('Backtracking'), ('Stack'), ('Queue'),
             ('Linked List'), ('Two Pointers'), ('Sliding Window')) AS standard (name)
WHERE NOT EXISTS (SELECT 1 FROM careercrack.tags existing WHERE lower(existing.name) = lower(standard.name));

UPDATE careercrack.tags
SET is_default = TRUE
WHERE lower(name) IN ('array', 'string', 'hash table', 'dynamic programming', 'math', 'sorting', 'greedy',
                      'depth-first search', 'binary search', 'tree', 'graph', 'backtracking', 'stack', 'queue',
                      'linked list', 'two pointers', 'sliding window');
