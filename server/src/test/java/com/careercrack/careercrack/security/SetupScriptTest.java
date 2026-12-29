package com.careercrack.careercrack.security;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;

/** The repository is public, so the database setup script must not carry a password. */
class SetupScriptTest {

    @Test
    void theDatabaseSetupScriptHoldsNoPassword() throws IOException {
        // tests run in the server folder
        String script = Files.readString(Path.of("db.sql"));

        assertThat(script).containsPattern("(?i)password\\s+:'password'")
                .doesNotContainPattern("(?i)password\\s+'");
    }
}
