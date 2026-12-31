package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

/** The repository is public, so the database setup scripts must not carry a password. */
class SetupScriptTest {

    @Test
    void theDatabaseSetupScriptHoldsNoPassword() throws IOException {
        // tests run in the server folder
        String script = Files.readString(Path.of("db.sql"));

        assertThat(script)
                .containsPattern("(?i)password\\s+:'password'")
                .containsPattern("(?i)password\\s+:'app_password'")
                .doesNotContainPattern("(?i)password\\s+'");
        assertThat(Files.readString(Path.of("db-app-rights.sql"))).doesNotContainPattern("(?i)password\\s+'");
    }
}
