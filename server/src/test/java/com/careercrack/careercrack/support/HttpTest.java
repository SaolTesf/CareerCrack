package com.careercrack.careercrack.support;

import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Starts the whole app on a free port, with the real database, and talks to it over HTTP only.
 * The accounts a test creates are deleted again afterwards, so it can run on a development database.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.reminders.enabled=false",
        "app.storage.directory=target/test-documents"
})
public abstract class HttpTest {

    protected static final String PASSWORD = "correct-horse-battery";

    @LocalServerPort
    private int port;

    @Autowired
    protected JdbcTemplate jdbc;

    private final List<Long> accountIds = new ArrayList<>();

    /** A registered account and a client that is logged in as it. */
    public record Account(long id, String username, String email, Api api) {
    }

    @AfterEach
    void deleteAccounts() {
        for (Long id : accountIds) {
            jdbc.update("DELETE FROM careercrack.users WHERE id = ?", id);
        }
    }

    protected Api anonymous() {
        return new Api("http://localhost:" + port, null);
    }

    /** Registers a new account under a name nobody else has. */
    protected Account register() {
        String username = "u" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        return register(username, username + "@example.com");
    }

    protected Account register(String username, String email) {
        Api.Response response = anonymous().post("/api/auth/register", Map.of(
                "firstName", "Test", "lastName", "User",
                "username", username, "email", email, "plainPassword", PASSWORD));
        if (response.status() != 200) {
            throw new IllegalStateException("Registration failed: " + response.status() + " " + response.text());
        }
        JsonNode json = response.json();
        long id = json.get("user").get("id").asLong();
        accountIds.add(id);
        return new Account(id, username, email, anonymous().withToken(json.get("token").asString()));
    }

    protected Api.Response login(String identifier, String password) {
        return anonymous().post("/api/auth/login", Map.of("identifier", identifier, "password", password));
    }
}
