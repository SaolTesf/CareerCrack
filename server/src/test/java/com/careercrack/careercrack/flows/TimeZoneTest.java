package com.careercrack.careercrack.flows;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.TimeZone;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Every time the API sends says which zone it is in, and means the right moment wherever the server runs. */
class TimeZoneTest extends FlowTest {

    @Autowired
    private JdbcClient jdbc;

    private TimeZone zone;
    private Instant start;

    @BeforeEach
    void runTheServerFarFromUtc() {
        zone = TimeZone.getDefault();
        TimeZone.setDefault(TimeZone.getTimeZone("America/Los_Angeles"));
        start = Instant.now().minusSeconds(5);
    }

    @AfterEach
    void restoreTheZone() {
        TimeZone.setDefault(zone);
    }

    @Test
    void recordsCarryTheMomentTheyWereMade() throws Exception {
        Account user = register();
        long company = createCompany(user, "Acme");
        createContact(user, company, "Kim");
        long application = createApplication(user, """
                {"companyId":%d,"roleTitle":"Engineer","status":"APPLIED"}
                """.formatted(company));
        createEvent(user, application, "Screen", "2030-01-05T17:00:00Z");
        sendJson(user, post("/api/applications/{id}/activities", application), """
                {"activityType":"NOTE","title":"Call notes"}
                """).andExpect(status().isCreated());
        uploadDocument(user, "RESUME", "Resume");
        importCsv(user, "Company,Role title\nGlobex,Analyst\n");
        sendJson(user, post("/api/problems"), """
                {"categoryId":%d,"title":"Two Sum"}
                """.formatted(jdbc.sql("SELECT min(id) FROM careercrack.problem_categories")
                .query(Long.class).single())).andExpect(status().isCreated());

        assertRecent(fetch(user, "/api/companies"), "createdAt", "updatedAt");
        assertRecent(fetch(user, "/api/contacts"), "createdAt", "updatedAt");
        // the application, its stage history and its event
        assertRecent(fetch(user, "/api/applications/" + application), "createdAt", "updatedAt", "changedAt");
        assertRecent(fetch(user, "/api/applications/" + application + "/history"), "changedAt");
        assertRecent(fetch(user, "/api/applications/" + application + "/activities"), "createdAt", "updatedAt");
        assertRecent(fetch(user, "/api/documents"), "createdAt");
        assertRecent(fetch(user, "/api/imports"), "createdAt", "completedAt");
        assertRecent(fetch(user, "/api/problems"), "createdAt", "updatedAt");
    }

    @Test
    void errorsCarryTheMomentTheyHappened() throws Exception {
        Account user = register();

        // from a controller, and from the two places in the security filters
        assertRecent(body(sendJson(user, post("/api/companies"), "{}").andExpect(status().isBadRequest())),
                "timestamp");
        assertRecent(body(mockMvc.perform(get("/api/companies")).andExpect(status().isUnauthorized())),
                "timestamp");
        assertRecent(body(mockMvc.perform(get("/api/companies").header(HttpHeaders.AUTHORIZATION, "Bearer nonsense"))
                .andExpect(status().isUnauthorized())), "timestamp");
    }

    @Test
    void changingThePasswordRecordsWhenThatWas() throws Exception {
        Account user = register();

        sendJson(user, put("/api/users/me/password"), """
                {"currentPassword":"%s","newPassword":"another-long-password"}
                """.formatted(PASSWORD)).andExpect(status().isOk());

        OffsetDateTime updated = jdbc.sql("SELECT updated_at FROM careercrack.users WHERE id = :id")
                .param("id", user.id()).query(OffsetDateTime.class).single();
        assertThat(updated.toInstant()).isBetween(start, Instant.now().plusSeconds(5));
    }

    @Test
    void noColumnKeepsATimeWithoutItsZone() {
        assertThat(jdbc.sql("""
                SELECT table_name || '.' || column_name FROM information_schema.columns
                WHERE table_schema = 'careercrack' AND data_type = 'timestamp without time zone'
                  AND table_name <> 'flyway_schema_history'
                """).query(String.class).list()).isEmpty();
    }

    private void assertRecent(String json, String... fields) {
        for (String field : fields) {
            // read as a list wherever the field is in the answer
            List<Object> times = JsonPath.read(json, "$.." + field);
            assertThat(times).as(field).isNotEmpty().allSatisfy(time ->
                    assertThat(Instant.parse((String) time)).isBetween(start, Instant.now().plusSeconds(5)));
        }
    }
}
