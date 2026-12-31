package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.support.ApiTest;
import com.careercrack.careercrack.user.User;
import com.careercrack.careercrack.user.UserRepository;
import com.jayway.jsonpath.JsonPath;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.util.Date;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

/** A login token has to stop working once the password changes, the person logs out or the account is gone. */
class TokenRevocationTest extends ApiTest {

    private static final String NEW_PASSWORD = "an-even-better-battery";

    @Autowired
    private UserRepository userRepository;

    @Value("${jwt.secret}")
    private String secret;

    @Test
    void anOldTokenStopsWorkingAfterAPasswordChange() throws Exception {
        Account user = register();
        String otherDevice = loginToken(user.username(), PASSWORD);

        changePassword(user).andExpect(status().is2xxSuccessful());

        assertThat(answerTo(user.token())).isEqualTo(401);
        assertThat(answerTo(otherDevice)).isEqualTo(401);
    }

    @Test
    void theNewTokenWorksAfterAPasswordChange() throws Exception {
        Account user = register();

        String body = changePassword(user)
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(answerTo(JsonPath.read(body, "$.token"))).isEqualTo(200);
        assertThat(answerTo(loginToken(user.username(), NEW_PASSWORD))).isEqualTo(200);
    }

    @Test
    void aTokenStopsWorkingAfterLogout() throws Exception {
        Account user = register();
        String otherDevice = loginToken(user.username(), PASSWORD);

        logout(user).andExpect(status().isNoContent());

        // logging out ends the login everywhere, and logging in again works
        assertThat(answerTo(user.token())).isEqualTo(401);
        assertThat(answerTo(otherDevice)).isEqualTo(401);
        assertThat(answerTo(loginToken(user.username(), PASSWORD))).isEqualTo(200);
    }

    @Test
    void loggingOutLeavesOtherAccountsSignedIn() throws Exception {
        Account user = register();
        Account other = register();

        logout(user).andExpect(status().isNoContent());

        assertThat(answerTo(other.token())).isEqualTo(200);
    }

    @Test
    void savingAnOlderCopyOfTheAccountDoesNotBringEarlierLoginsBack() throws Exception {
        Account user = register();
        // what a profile change running at the same time would hold
        User olderCopy = userRepository.findById(user.id()).orElseThrow();

        logout(user);
        olderCopy.setFirstName("Changed");
        userRepository.save(olderCopy);

        assertThat(answerTo(user.token())).isEqualTo(401);
    }

    @Test
    void savingAnOlderCopyOfTheAccountDoesNotBringTheOldPasswordBack() throws Exception {
        Account user = register();
        User olderCopy = userRepository.findById(user.id()).orElseThrow();

        changePassword(user).andExpect(status().isOk());
        olderCopy.setFirstName("Changed");
        userRepository.save(olderCopy);

        login(user.username(), PASSWORD).andExpect(status().isUnauthorized());
        login(user.username(), NEW_PASSWORD).andExpect(status().isOk());
    }

    @Test
    void aTokenOfADeletedAccountDoesNotOpenANewAccountWithTheSameName() throws Exception {
        Account first = register();
        mockMvc.perform(post("/api/users/me/delete")
                        .header(HttpHeaders.AUTHORIZATION, first.bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isNoContent());

        register(first.username());

        assertThat(answerTo(first.token())).isEqualTo(401);
    }

    @Test
    void aTokenInTheOldFormatIsRefused() throws Exception {
        Account user = register();
        // properly signed and not expired, but naming the user the way tokens used to
        String old = Jwts.builder()
                .subject(user.username())
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(secret)), Jwts.SIG.HS256)
                .compact();

        assertThat(answerTo(old)).isEqualTo(401);
    }

    private int answerTo(String token) throws Exception {
        return mockMvc.perform(get("/api/companies").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private String loginToken(String username, String password) throws Exception {
        String body = login(username, password)
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return JsonPath.read(body, "$.token");
    }

    private ResultActions logout(Account user) throws Exception {
        return mockMvc.perform(post("/api/auth/logout").header(HttpHeaders.AUTHORIZATION, user.bearer()));
    }

    private ResultActions changePassword(Account user) throws Exception {
        return mockMvc.perform(put("/api/users/me/password")
                .header(HttpHeaders.AUTHORIZATION, user.bearer())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"currentPassword":"%s","newPassword":"%s"}
                        """.formatted(PASSWORD, NEW_PASSWORD)));
    }
}
