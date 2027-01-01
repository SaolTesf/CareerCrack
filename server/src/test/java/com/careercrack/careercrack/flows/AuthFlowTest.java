package com.careercrack.careercrack.flows;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

/** Register, log in, change the profile and the password, and delete the account. */
class AuthFlowTest extends FlowTest {

    private static final String NEW_PASSWORD = "an-even-better-battery";

    @Test
    void registeringAnswersWithTheAccountAndAWorkingTokenButNoPasswordData() throws Exception {
        String name = uniqueName();

        String answer = body(mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Ada","lastName":"Lovelace","username":"%s","email":"%s@test.example",
                                 "plainPassword":"%s"}
                                """.formatted(name, name, PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.firstName").value("Ada"))
                .andExpect(jsonPath("$.user.lastName").value("Lovelace"))
                .andExpect(jsonPath("$.user.username").value(name))
                .andExpect(jsonPath("$.user.email").value(name + "@test.example"))
                .andExpect(jsonPath("$.user.hashedPassword").doesNotExist())
                .andExpect(jsonPath("$.user.tokenVersion").doesNotExist()));
        deleteAfterwards(number(answer, "$.user.id"));

        mockMvc.perform(get("/api/users/{id}", number(answer, "$.user.id"))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + FlowTest.<String>read(answer, "$.token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(name));
    }

    @Test
    void loggingInWorksWithTheUsernameOrTheEmail() throws Exception {
        String name = uniqueName();
        Account user = register(name, name + "@example.com");

        for (String identifier : List.of(user.username(), user.email())) {
            login(identifier, PASSWORD)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.token").isNotEmpty())
                    .andExpect(jsonPath("$.user.id").value(user.id().intValue()));
        }
    }

    @Test
    void aWrongPasswordAndAnUnknownNameGetTheSameAnswer() throws Exception {
        Account user = register();

        for (String identifier : List.of(user.username(), user.email(), uniqueName(), uniqueName() + "@test.example")) {
            login(identifier, "not-the-password")
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.message").value("Username/Email or password was incorrect"));
        }
    }

    @Test
    void aTakenUsernameOrEmailCannotBeRegisteredAgain() throws Exception {
        Account user = register();
        String other = uniqueName();

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registration(user.username(), other + "@test.example")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Username is already taken"));
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registration(other, user.email())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Email is already in use"));
    }

    @Test
    void missingFieldsAreReportedByName() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.firstName").exists())
                .andExpect(jsonPath("$.fieldErrors.lastName").exists())
                .andExpect(jsonPath("$.fieldErrors.username").exists())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.plainPassword").exists());
    }

    @Test
    void theProfileCanBeChangedButNotToAnotherAccountsEmail() throws Exception {
        Account user = register();
        Account other = register();

        sendJson(user, put("/api/users/{id}", user.id()), """
                {"firstName":"Grace","lastName":"Hopper","email":"%s.new@test.example","currentPassword":"%s"}
                """.formatted(user.username(), PASSWORD))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Grace"))
                .andExpect(jsonPath("$.email").value(user.username() + ".new@test.example"))
                .andExpect(jsonPath("$.username").value(user.username()));
        sendJson(user, put("/api/users/{id}", user.id()), """
                {"firstName":"Grace","lastName":"Hopper","email":"%s","currentPassword":"%s"}
                """.formatted(other.email(), PASSWORD))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.fieldErrors.email").value("Email is already in use"));

        send(user, get("/api/users/{id}", user.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lastName").value("Hopper"))
                .andExpect(jsonPath("$.email").value(user.username() + ".new@test.example"));
    }

    @Test
    void theEmailAddressChangesOnlyWithThePassword() throws Exception {
        Account user = register();
        String address = uniqueName() + "@test.example";

        changeEmail(user, address, "")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.currentPassword")
                        .value("Enter your password to change your email address"));
        changeEmail(user, address, "not-the-password")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.currentPassword").value("Current password is incorrect"));
        login(address, PASSWORD).andExpect(status().isUnauthorized());

        changeEmail(user, address, PASSWORD).andExpect(status().isOk());
        login(address, PASSWORD).andExpect(status().isOk());
    }

    @Test
    void thePasswordCannotBeGuessedThroughTheProfile() throws Exception {
        Account user = register();
        String address = uniqueName() + "@test.example";

        for (int guess = 0; guess < 10; guess++) {
            changeEmail(user, address, "guess-number-" + guess).andExpect(status().isBadRequest());
        }

        changeEmail(user, address, PASSWORD).andExpect(status().isTooManyRequests());
        // the same count as a password change, so there are not ten more guesses there
        changePassword(user, PASSWORD, NEW_PASSWORD).andExpect(status().isTooManyRequests());
    }

    private ResultActions changeEmail(Account user, String email, String password) throws Exception {
        return sendJson(user, put("/api/users/{id}", user.id()), """
                {"firstName":"Grace","lastName":"Hopper","email":"%s","currentPassword":"%s"}
                """.formatted(email, password));
    }

    @Test
    void thePasswordChangesOnlyWithTheCurrentOneAndForADifferentOne() throws Exception {
        Account user = register();

        changePassword(user, "not-the-password", NEW_PASSWORD)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.currentPassword").value("Current password is incorrect"));
        changePassword(user, PASSWORD, PASSWORD)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.newPassword")
                        .value("New password must differ from the current password"));
        changePassword(user, PASSWORD, "short")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.newPassword").value("Password must be at least 8 characters"));
        String answer = body(changePassword(user, PASSWORD, NEW_PASSWORD).andExpect(status().isOk()));

        login(user.username(), PASSWORD).andExpect(status().isUnauthorized());
        login(user.username(), NEW_PASSWORD).andExpect(status().isOk());
        mockMvc.perform(get("/api/companies")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + FlowTest.<String>read(answer, "$.token")))
                .andExpect(status().isOk());
    }

    @Test
    void deletingTheAccountRemovesItAndEverythingInIt() throws Exception {
        Account user = register();
        long company = createCompany(user, "Initech");
        createApplication(user, """
                {"companyId":%d,"roleTitle":"Engineer"}
                """.formatted(company));

        sendJson(user, post("/api/users/me/delete"), "{\"password\":\"" + PASSWORD + "\"}")
                .andExpect(status().isNoContent());

        send(user, get("/api/companies")).andExpect(status().isUnauthorized());
        login(user.username(), PASSWORD).andExpect(status().isUnauthorized());
        // the name is free again, and the new account starts empty
        Account next = register(user.username(), user.email());
        assertThat(FlowTest.<Integer>read(fetch(next, "/api/companies"), "$.totalElements"))
                .isZero();
        assertThat(FlowTest.<Integer>read(fetch(next, "/api/applications"), "$.totalElements"))
                .isZero();
    }

    private ResultActions changePassword(Account user, String current, String next) throws Exception {
        return sendJson(user, put("/api/users/me/password"), """
                {"currentPassword":"%s","newPassword":"%s"}
                """.formatted(current, next));
    }

    private static String registration(String username, String email) {
        return """
                {"firstName":"Test","lastName":"User","username":"%s","email":"%s","plainPassword":"%s"}
                """.formatted(username, email, PASSWORD);
    }
}
