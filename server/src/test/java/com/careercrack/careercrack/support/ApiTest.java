package com.careercrack.careercrack.support;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/**
 * Base class for tests that send real requests through the security filters to a real database. Accounts made with
 * {@link #register()} are deleted after each test, and the database removes everything that belongs to them.
 */
@SpringBootTest
public abstract class ApiTest {

    protected static final String PASSWORD = "correct-horse-battery";

    @Autowired
    protected WebApplicationContext context;

    @Autowired
    protected JdbcClient jdbc;

    protected MockMvc mockMvc;
    private final List<Long> createdUsers = new ArrayList<>();

    protected record Account(Long id, String username, String email, String token) {
        public String bearer() {
            return "Bearer " + token;
        }
    }

    @BeforeEach
    void buildMockMvc() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @AfterEach
    void deleteCreatedUsers() {
        // the database removes everything that belongs to them
        createdUsers.forEach(id ->
                jdbc.sql("DELETE FROM careercrack.users WHERE id = ?").param(id).update());
        createdUsers.clear();
    }

    /** For an account a test registered by its own request. */
    protected void deleteAfterwards(Long id) {
        createdUsers.add(id);
    }

    protected static String uniqueName() {
        return "t" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
    }

    protected Account register() throws Exception {
        return register(uniqueName());
    }

    protected Account register(String username) throws Exception {
        return register(username, username + "@test.example");
    }

    protected Account register(String username, String email) throws Exception {
        String body = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {"firstName":"Test","lastName":"User","username":"%s","email":"%s","plainPassword":"%s"}
                        """.formatted(username, email, PASSWORD)))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        Long id = ((Number) JsonPath.read(body, "$.user.id")).longValue();
        createdUsers.add(id);
        return new Account(id, username, email, JsonPath.read(body, "$.token"));
    }

    protected ResultActions login(String identifier, String password) throws Exception {
        return mockMvc.perform(
                post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("""
                {"identifier":"%s","password":"%s"}
                """.formatted(
                                identifier, password)));
    }
}
