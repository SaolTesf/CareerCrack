package com.careercrack.careercrack.security;

import com.careercrack.careercrack.support.ApiTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpHeaders;

import java.util.Locale;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Guessing passwords has to get slow. */
@ExtendWith(OutputCaptureExtension.class)
class LoginLimitTest extends ApiTest {

    @Test
    void theEleventhWrongPasswordGets429() throws Exception {
        Account user = register();
        wrongPasswords(user.username(), 10);

        login(user.username(), "wrong-password")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER));
        // not even the right password gets through until the time is up
        login(user.username(), PASSWORD).andExpect(status().isTooManyRequests());
        // and writing the name differently does not start a new count
        login(user.username().toUpperCase(Locale.ROOT), "wrong-password").andExpect(status().isTooManyRequests());
    }

    @Test
    void theNameAndTheEmailAddressOfOneAccountShareTheCount() throws Exception {
        String username = uniqueName();
        // a short ending: the server does not take a longer one for an email address (B3 in the plan)
        Account user = register(username, username + "@test.io");
        wrongPasswords(user.username(), 10);

        login(user.email(), "wrong-password").andExpect(status().isTooManyRequests());
    }

    @Test
    void aSuccessfulLoginResetsTheCount() throws Exception {
        Account user = register();
        wrongPasswords(user.username(), 9);

        login(user.username(), PASSWORD).andExpect(status().isOk());

        wrongPasswords(user.username(), 10);
    }

    @Test
    void attemptsOnOneNameDoNotLockAnother() throws Exception {
        Account user = register();
        Account other = register();
        wrongPasswords(user.username(), 10);

        login(other.username(), PASSWORD).andExpect(status().isOk());
    }

    @Test
    void aFailedLoginIsLoggedWithoutTheTypedName(CapturedOutput output) throws Exception {
        Account user = register();
        String unknown = "nobody-" + uniqueName();
        int before = output.getAll().length();

        login(user.username(), "wrong-password").andExpect(status().isUnauthorized());
        login(unknown, "typed-secret").andExpect(status().isUnauthorized());

        assertThat(output.getAll().substring(before))
                .contains("Failed login for user " + user.id(), "Failed login for user unknown")
                .doesNotContain(user.username(), unknown, "wrong-password", "typed-secret");
    }

    private void wrongPasswords(String name, int times) throws Exception {
        for (int attempt = 1; attempt <= times; attempt++) {
            login(name, "wrong-password").andExpect(status().isUnauthorized());
        }
    }
}
