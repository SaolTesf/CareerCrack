package com.careercrack.careercrack.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.support.ApiTest;
import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.ResultActions;

/**
 * A new password has at least 8 characters and at most the 72 bytes that are read, and is not one that everybody uses.
 * Passwords that are already set keep working.
 */
class PasswordRulesTest extends ApiTest {

    private static final String TOO_LONG = "Password can be at most 72 characters, or fewer with accents or emoji";
    private static final String TOO_COMMON = "That password is too common. Choose another one";
    // 18 emoji of 4 bytes each are 72 bytes
    private static final String EMOJI = "😀".repeat(18);

    @Test
    void aPasswordOf72BytesIsAcceptedAndWorks() throws Exception {
        for (String password : new String[] {"a1".repeat(36), EMOJI}) {
            String username = uniqueName();
            keep(registerWith(username, password).andExpect(status().isOk()));

            login(username, password).andExpect(status().isOk());
        }
    }

    @Test
    void oneByteMoreIsRefused() throws Exception {
        for (String password : new String[] {"a1".repeat(36) + "a", EMOJI + "a", "é".repeat(37)}) {
            registerWith(uniqueName(), password)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors.plainPassword").value(TOO_LONG));
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"password1", "PassWord1", "12345678", "qwertyuiop"})
    void aCommonPasswordIsRefusedWhateverItsCapitals(String password) throws Exception {
        registerWith(uniqueName(), password)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.plainPassword").value(TOO_COMMON));
    }

    @Test
    void aShortPasswordIsOnlyToldToBeLonger() throws Exception {
        registerWith(uniqueName(), "1234567")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.plainPassword").value("Password must be at least 8 characters"));
    }

    @Test
    void theSameRulesApplyToAPasswordChange() throws Exception {
        Account user = register();

        changePassword(user, PASSWORD, "password123")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.newPassword").value(TOO_COMMON));
        changePassword(user, PASSWORD, EMOJI + "😀")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.newPassword").value(TOO_LONG));
        login(user.username(), PASSWORD).andExpect(status().isOk());
    }

    @Test
    void aPasswordFromBeforeTheRulesKeepsWorking() throws Exception {
        Account user = register();
        jdbc.sql("UPDATE careercrack.users SET hashed_password = ? WHERE id = ?")
                .params(new BCryptPasswordEncoder().encode("password1"), user.id())
                .update();

        login(user.username(), "password1").andExpect(status().isOk());
        changePassword(user, "password1", "a-much-less-usual-one").andExpect(status().isOk());
    }

    @Test
    void aPasswordThatIsFarTooLongIsNotEvenChecked() throws Exception {
        Account user = register();
        String endless = "a".repeat(1001);

        login(user.username(), endless)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.password").value("Password is too long"));
        changePassword(user, endless, "a-much-less-usual-one")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.currentPassword").value("Password is too long"));
        mockMvc.perform(post("/api/users/me/delete")
                        .header(HttpHeaders.AUTHORIZATION, user.bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"password\":\"" + endless + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.password").value("Password is too long"));
    }

    private ResultActions registerWith(String username, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                {"firstName":"Test","lastName":"User","username":"%s","email":"%s@test.example","plainPassword":"%s"}
                """.formatted(username, username, password)));
    }

    private ResultActions changePassword(Account user, String current, String next) throws Exception {
        return mockMvc.perform(put("/api/users/me/password")
                .header(HttpHeaders.AUTHORIZATION, user.bearer())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                {"currentPassword":"%s","newPassword":"%s"}
                """.formatted(current, next)));
    }

    private void keep(ResultActions registration) throws Exception {
        String body = registration.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        deleteAfterwards(((Number) JsonPath.read(body, "$.user.id")).longValue());
    }
}
