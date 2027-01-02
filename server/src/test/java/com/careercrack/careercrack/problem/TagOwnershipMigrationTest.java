package com.careercrack.careercrack.problem;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.env.Environment;

/**
 * V8 on a database that already has tags, in a throwaway database of its own. It needs a database user that may create
 * one, as in CI; without that right it is skipped.
 */
@SpringBootTest
class TagOwnershipMigrationTest {

    private static final String LINKS = """
            SELECT u.username || ': ' || p.title || ' [' || t.name || ']'
            FROM careercrack.problem_tags pt
            JOIN careercrack.problems p ON p.id = pt.problem_id
            JOIN careercrack.users u ON u.id = p.user_id
            JOIN careercrack.tags t ON t.id = pt.tag_id
            ORDER BY 1""";

    @Autowired
    private Environment environment;

    @Test
    void everyProblemKeepsItsTagsAndEveryTypedTagGetsAnOwner() throws SQLException {
        String url = environment.getRequiredProperty("spring.datasource.url");
        String user = environment.getRequiredProperty("spring.flyway.user");
        String password = environment.getRequiredProperty("spring.flyway.password");
        String name =
                "tag_migration_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        try (Connection server = DriverManager.getConnection(url, user, password)) {
            assumeTrue(
                    strings(server, "SELECT rolcreatedb OR rolsuper FROM pg_roles WHERE rolname = current_user")
                            .equals(List.of("t")),
                    "needs a database user that may create a database");
            run(server, "CREATE DATABASE " + name);
            try {
                int query = url.indexOf('?');
                String address = query < 0 ? url : url.substring(0, query);
                String scratch = address.substring(0, address.lastIndexOf('/') + 1)
                        + name
                        + (query < 0 ? "" : url.substring(query));
                migrate(scratch, user, password, "7");
                try (Connection database = DriverManager.getConnection(scratch, user, password)) {
                    addTagsAsTheyWereBefore(database);
                    List<String> before = strings(database, LINKS);

                    migrate(scratch, user, password, "8");

                    check(database, before);
                }
            } finally {
                run(server, "DROP DATABASE " + name + " WITH (FORCE)");
            }
        }
    }

    private static void addTagsAsTheyWereBefore(Connection database) throws SQLException {
        // a database made before Flyway may have the rule under another name, or an index doing the same
        run(database, "ALTER TABLE careercrack.tags RENAME CONSTRAINT tags_name_key TO ukt48xdq560gs3gap9g7jg36kgc");
        run(database, "CREATE UNIQUE INDEX tags_name_by_hand ON careercrack.tags (name)");
        run(database, """
                INSERT INTO careercrack.users (first_name, last_name, username, email, hashed_password)
                VALUES ('A', 'One', 'ann', 'ann@test.example', 'x'), ('B', 'Two', 'bob', 'bob@test.example', 'x');
                INSERT INTO careercrack.problems (user_id, category_id, title, status)
                SELECT u.id, (SELECT min(id) FROM careercrack.problem_categories), t.title, 'TODO'
                FROM careercrack.users u CROSS JOIN (VALUES ('first'), ('second')) AS t (title);
                INSERT INTO careercrack.tags (name) VALUES ('both typed'), ('only ann'), ('on no problem');
                INSERT INTO careercrack.problem_tags (problem_id, tag_id)
                SELECT p.id, t.id
                FROM careercrack.problems p
                JOIN careercrack.users u ON u.id = p.user_id
                JOIN careercrack.tags t ON t.name IN ('both typed', 'Array')
                    OR (t.name = 'only ann' AND u.username = 'ann')""");
    }

    private static void check(Connection database, List<String> before) throws SQLException {
        assertThat(strings(database, LINKS)).isEqualTo(before).hasSize(10);
        assertThat(strings(database, """
                        SELECT t.name || ' of ' || coalesce(u.username, 'nobody')
                        FROM careercrack.tags t LEFT JOIN careercrack.users u ON u.id = t.user_id
                        WHERE NOT t.is_default"""))
                // in any order: databases do not sort text with spaces in it alike
                .containsExactlyInAnyOrder(
                        "both typed of ann", "both typed of bob", "on no problem of nobody", "only ann of ann");
        assertThat(strings(database, "SELECT count(*) FROM careercrack.tags WHERE name = 'Array'"))
                .containsExactly("1");
        // no problem points at a tag that belongs to somebody else
        assertThat(strings(database, """
                        SELECT count(*) FROM careercrack.problem_tags pt
                        JOIN careercrack.problems p ON p.id = pt.problem_id
                        JOIN careercrack.tags t ON t.id = pt.tag_id
                        WHERE t.user_id <> p.user_id""")).containsExactly("0");

        run(database, "DELETE FROM careercrack.users WHERE username = 'ann'");

        assertThat(strings(database, "SELECT name FROM careercrack.tags WHERE NOT is_default ORDER BY 1"))
                .containsExactly("both typed", "on no problem");
    }

    private static void migrate(String url, String user, String password, String version) {
        Flyway.configure()
                .dataSource(url, user, password)
                .schemas("careercrack")
                .defaultSchema("careercrack")
                .createSchemas(true)
                .target(version)
                .load()
                .migrate();
    }

    private static void run(Connection connection, String sql) throws SQLException {
        try (Statement statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private static List<String> strings(Connection connection, String sql) throws SQLException {
        try (Statement statement = connection.createStatement();
                ResultSet rows = statement.executeQuery(sql)) {
            List<String> values = new ArrayList<>();
            while (rows.next()) {
                values.add(rows.getString(1));
            }
            return values;
        }
    }
}
