package com.careercrack.careercrack.security;

import com.careercrack.careercrack.models.User;
import com.careercrack.careercrack.services.RateLimiter;
import com.careercrack.careercrack.support.ApiTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Who a login name or an email address belongs to, and that nobody can take a second spelling of it. */
class LoginIdentityTest extends ApiTest {

    @MockitoSpyBean
    private BCryptPasswordEncoder passwordEncoder;

    @MockitoSpyBean
    private RateLimiter rateLimiter;

    @Autowired
    private ObjectMapper json;

    // accounts written straight to the database, as if they were there before the rules
    private final List<Long> savedUsers = new ArrayList<>();

    @AfterEach
    void deleteSavedUsers() {
        savedUsers.forEach(userRepository::deleteById);
        savedUsers.clear();
    }

    @Test
    void logsInWithAnEmailAddressThatHasALongEnding() throws Exception {
        String name = uniqueName();
        register(name, name + "@firm.careers");

        login(name + "@firm.careers", PASSWORD).andExpect(status().isOk());
    }

    @Test
    void capitalLettersDoNotMatterInEitherLoginName() throws Exception {
        String name = uniqueName();
        Account user = register(name, name + "@test.io");

        login(name.toUpperCase(Locale.ROOT), PASSWORD)
                .andExpect(status().isOk()).andExpect(jsonPath("$.user.id").value(user.id()));
        login(user.email().toUpperCase(Locale.ROOT), PASSWORD)
                .andExpect(status().isOk()).andExpect(jsonPath("$.user.id").value(user.id()));
    }

    @Test
    void emailAddressesAreSavedInLowerCase() throws Exception {
        String name = uniqueName();
        Account user = register(name, "Mixed." + name + "@Test.Example");

        assertThat(storedEmail(user)).isEqualTo("mixed." + name + "@test.example");
        mockMvc.perform(put("/api/users/{id}", user.id()).header(HttpHeaders.AUTHORIZATION, user.bearer())
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of(
                                "firstName", "Test", "lastName", "User", "email", "Other." + name + "@Test.Example"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("other." + name + "@test.example"));
        assertThat(storedEmail(user)).isEqualTo("other." + name + "@test.example");
    }

    @Test
    void aSecondAccountCannotUseTheSameAddressOrNameInOtherCapitals() throws Exception {
        Account user = register();

        registration(uniqueName(), user.email().toUpperCase(Locale.ROOT))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Email is already in use"));
        registration(user.username().toUpperCase(Locale.ROOT), uniqueName() + "@test.example")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Username is already taken"));
    }

    @Test
    void theAvailabilityChecksIgnoreCapitalsToo() throws Exception {
        Account user = register();

        mockMvc.perform(get("/api/users/email-check/{email}", user.email().toUpperCase(Locale.ROOT))
                        .header(HttpHeaders.AUTHORIZATION, user.bearer()))
                .andExpect(content().string("true"));
        mockMvc.perform(get("/api/users/username-check/{name}", user.username().toUpperCase(Locale.ROOT))
                        .header(HttpHeaders.AUTHORIZATION, user.bearer()))
                .andExpect(content().string("true"));
    }

    @Test
    void theDatabaseItselfRefusesASecondSpelling() throws Exception {
        Account user = register();

        assertThatThrownBy(() -> save(user.username().toUpperCase(Locale.ROOT), uniqueName() + "@test.example"))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("users_username_lower_key");
        assertThatThrownBy(() -> save(uniqueName(), user.email().toUpperCase(Locale.ROOT)))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("users_email_lower_key");
    }

    @ParameterizedTest
    @ValueSource(strings = {"two words", "name@example.com", "line\nbreak", "accéntéd", "semi;colon"})
    void newUsernamesMayOnlyHoldPlainCharacters(String username) throws Exception {
        registration(username, uniqueName() + "@test.example")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.username").exists());
    }

    @Test
    void letterDigitsDotsUnderscoresAndDashesAreAllowed() throws Exception {
        register("A.b_c-9" + uniqueName());
    }

    @Test
    void usernamesFromBeforeTheRuleStillWork() throws Exception {
        User old = save("Old Timer@" + uniqueName(), uniqueName() + "@test.example");

        login(old.getUsername(), PASSWORD).andExpect(status().isOk());
        login(old.getUsername().toLowerCase(Locale.ROOT), PASSWORD)
                .andExpect(status().isOk()).andExpect(jsonPath("$.user.id").value(old.getId()));
    }

    @Test
    void anAddressMeansItsOwnerEvenWhenSomebodyElseHasItAsAUsername() throws Exception {
        Account owner = register();
        save(owner.email(), uniqueName() + "@test.example");

        login(owner.email(), PASSWORD)
                .andExpect(status().isOk()).andExpect(jsonPath("$.user.id").value(owner.id()));
    }

    @Test
    void anUnknownNameCostsTheSameWorkAsAKnownOne() throws Exception {
        Account user = register();
        String unknown = "nobody-" + uniqueName();
        for (String identifier : List.of(user.username(), unknown)) {
            clearInvocations(passwordEncoder, rateLimiter);

            login(identifier, "wrong-password").andExpect(status().isUnauthorized());

            // one password hash, and two counts in the database
            verify(passwordEncoder).matches(eq("wrong-password"), anyString());
            verify(rateLimiter, times(2)).attempt(anyString(), anyInt(), any());
        }
    }

    @Test
    void anOverlongPasswordIsSimplyWrong() throws Exception {
        Account user = register();
        String password = "x".repeat(100);

        login(user.username(), password).andExpect(status().isUnauthorized());
        login("nobody-" + uniqueName(), password).andExpect(status().isUnauthorized());
    }

    private String storedEmail(Account user) {
        return userRepository.findById(user.id()).orElseThrow().getEmail();
    }

    private ResultActions registration(String username, String email) throws Exception {
        return mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("firstName", "Test", "lastName", "User",
                        "username", username, "email", email, "plainPassword", PASSWORD))));
    }

    private User save(String username, String email) {
        User user = new User();
        user.setFirstName("Test");
        user.setLastName("User");
        user.setUsername(username);
        user.setEmail(email);
        user.setHashedPassword(passwordEncoder.encode(PASSWORD));
        User saved = userRepository.saveAndFlush(user);
        savedUsers.add(saved.getId());
        return saved;
    }
}
