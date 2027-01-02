package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.common.RateLimiter;
import com.careercrack.careercrack.support.ApiTest;
import com.careercrack.careercrack.user.User;
import com.careercrack.careercrack.user.UserRepository;
import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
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

/** Who a login name or an email address belongs to, and that nobody can take a second spelling of it. */
class LoginIdentityTest extends ApiTest {

    @MockitoSpyBean
    private BCryptPasswordEncoder passwordEncoder;

    @MockitoSpyBean
    private RateLimiter rateLimiter;

    @Autowired
    private ObjectMapper json;

    @Autowired
    private UserRepository userRepository;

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
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value(user.id()));
        login(user.email().toUpperCase(Locale.ROOT), PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value(user.id()));
    }

    @Test
    void emailAddressesAreSavedInLowerCase() throws Exception {
        String name = uniqueName();
        Account user = register(name, "Mixed." + name + "@Test.Example");

        assertThat(storedEmail(user)).isEqualTo("mixed." + name + "@test.example");
        mockMvc.perform(put("/api/users/{id}", user.id())
                        .header(HttpHeaders.AUTHORIZATION, user.bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "firstName",
                                "Test",
                                "lastName",
                                "User",
                                "email",
                                "Other." + name + "@Test.Example",
                                "currentPassword",
                                PASSWORD))))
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
    void theProfileRefusesAnotherAccountsAddressInOtherCapitals() throws Exception {
        Account user = register();
        Account other = register();

        mockMvc.perform(put("/api/users/{id}", user.id())
                        .header(HttpHeaders.AUTHORIZATION, user.bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "firstName",
                                "Test",
                                "lastName",
                                "User",
                                "email",
                                other.email().toUpperCase(Locale.ROOT),
                                "currentPassword",
                                PASSWORD))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.fieldErrors.email").value("Email is already in use"));
    }

    @Test
    void thereIsNoWayToAskWhetherSomebodyHasAnAccount() throws Exception {
        Account user = register();

        for (String path : List.of("/api/users/email-check/" + user.email(), "/api/users/username-check/someone")) {
            mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, user.bearer()))
                    .andExpect(status().isNotFound());
        }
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
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value(old.getId()));
    }

    @Test
    void anAddressMeansItsOwnerEvenWhenSomebodyElseHasItAsAUsername() throws Exception {
        Account owner = register();
        save(owner.email(), uniqueName() + "@test.example");

        login(owner.email(), PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value(owner.id()));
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

    @Test
    void aLoginNameLongerThanAnyAccountCanHaveIsRefusedUnread() throws Exception {
        login("x".repeat(250) + "@test.example", PASSWORD).andExpect(status().isBadRequest());

        verify(rateLimiter, never()).attempt(anyString(), anyInt(), any());
    }

    @Test
    void theLongestAddressThereIsRoomForStillLogsIn() throws Exception {
        String name = uniqueName();
        String email = name + "a".repeat(64 - name.length()) + "@" + ("b".repeat(63) + ".").repeat(2) + "c".repeat(62);
        assertThat(email).hasSize(255);
        register(name, email);

        login(email, PASSWORD).andExpect(status().isOk());
    }

    @Test
    void anOlderUsernameCannotBecomeSomebodyElsesAddress() throws Exception {
        User old = save("sam@" + uniqueName(), uniqueName() + "@test.example");
        Account stranger = register();

        registration(uniqueName(), old.getUsername().toUpperCase(Locale.ROOT)).andExpect(status().isConflict());
        changeEmail(stranger.id(), stranger.bearer(), old.getUsername()).andExpect(status().isConflict());

        login(old.getUsername(), PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value(old.getId()));
    }

    @Test
    void itsOwnerMayStillUseSuchAUsernameAsTheirAddress() throws Exception {
        String name = "sam@" + uniqueName();
        User old = save(name, uniqueName() + "@test.example");
        String body = login(name, PASSWORD).andReturn().getResponse().getContentAsString();

        changeEmail(old.getId(), "Bearer " + JsonPath.read(body, "$.token"), name)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(name));
    }

    @Test
    void anAddressWithLettersThatJavaLowerCasesItsOwnWayStillLogsIn() throws Exception {
        // PostgreSQL makes a plain i of a dotted capital one, and the usual small sigma of one that ends a word
        Account user = register(uniqueName(), "İpek.ΟΔΟΣ@" + uniqueName() + ".example");
        login(user.email(), PASSWORD).andExpect(status().isOk());

        String changed = "İkinci.ΟΔΟΣ@" + uniqueName() + ".example";
        changeEmail(user.id(), user.bearer(), changed).andExpect(status().isOk());
        login(changed, PASSWORD).andExpect(status().isOk());
    }

    @Test
    void aDottedCapitalDoesNotStartANewCountForTheSameName() throws Exception {
        String name = "missing-" + uniqueName();
        for (int attempt = 0; attempt < 10; attempt++) {
            login(name, "wrong-password").andExpect(status().isUnauthorized());
        }

        login(name.replace("missing", "mİssing"), "wrong-password").andExpect(status().isTooManyRequests());
    }

    private String storedEmail(Account user) {
        return userRepository.findById(user.id()).orElseThrow().getEmail();
    }

    private ResultActions registration(String username, String email) throws Exception {
        return mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of(
                        "firstName",
                        "Test",
                        "lastName",
                        "User",
                        "username",
                        username,
                        "email",
                        email,
                        "plainPassword",
                        PASSWORD))));
    }

    private ResultActions changeEmail(Long id, String bearer, String email) throws Exception {
        return mockMvc.perform(put("/api/users/{id}", id)
                .header(HttpHeaders.AUTHORIZATION, bearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(
                        Map.of("firstName", "Test", "lastName", "User", "email", email, "currentPassword", PASSWORD))));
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
