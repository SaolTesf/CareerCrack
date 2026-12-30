package com.careercrack.careercrack.flows;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;

/** Create applications with a new or existing company, move cards, applied date, history, order and filters. */
class ApplicationFlowTest extends FlowTest {

    @Test
    void aNewCompanyNameMakesTheCompanyAndLaterUsesOfItFindItAgain() throws Exception {
        Account user = register();

        long first = createApplication(user, "{\"companyName\":\"  Acme Corp  \",\"roleTitle\":\"Backend\"}");
        long company = number(fetch(user, "/api/applications/" + first), "$.companyId");
        long second = createApplication(user, "{\"companyName\":\"ACME CORP\",\"roleTitle\":\"Frontend\"}");
        long third = createApplication(user, "{\"companyId\":%d,\"roleTitle\":\"Data\"}".formatted(company));

        for (long application : List.of(second, third)) {
            assertThat(number(fetch(user, "/api/applications/" + application), "$.companyId"))
                    .isEqualTo(company);
        }
        String companies = fetch(user, "/api/companies");
        assertThat(FlowTest.<Integer>read(companies, "$.totalElements")).isEqualTo(1);
        // saved as first typed, without the spaces around it
        assertThat(FlowTest.<String>read(companies, "$.content[0].name")).isEqualTo("Acme Corp");
    }

    @Test
    void anApplicationThatHasBeenSentGetsAnAppliedDate() throws Exception {
        Account user = register();
        LocalDate before = LocalDate.now();

        long bookmarked = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"A\"}");
        long applied = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"B\",\"status\":\"APPLIED\"}");
        long interviewing = createApplication(
                user,
                "{\"companyName\":\"Acme\",\"roleTitle\":\"C\",\"status\":\"INTERVIEWING\",\"appliedDate\":\"2026-01-02\"}");
        long rejected =
                createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"D\",\"status\":\"REJECTED\"}");
        // every stage that means it has been sent, not only the first of them
        List<Long> further = new ArrayList<>();
        for (String stage : List.of("INTERVIEWING", "OFFER_RECEIVED")) {
            further.add(createApplication(
                    user, "{\"companyName\":\"Acme\",\"roleTitle\":\"E\",\"status\":\"%s\"}".formatted(stage)));
            long moved = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"F\"}");
            move(user, moved, stage, null);
            further.add(moved);
            long edited = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"G\"}");
            sendJson(user, put("/api/applications/{id}", edited), """
                    {"companyId":%d,"roleTitle":"G","status":"%s"}
                    """.formatted(
                                    number(fetch(user, "/api/applications/" + edited), "$.companyId"), stage))
                    .andExpect(status().isOk());
            further.add(edited);
        }

        assertThat(appliedDate(user, bookmarked)).isNull();
        assertThat(LocalDate.parse(appliedDate(user, applied))).isBetween(before, LocalDate.now());
        assertThat(appliedDate(user, interviewing)).isEqualTo("2026-01-02");
        assertThat(appliedDate(user, rejected)).isNull();
        for (long application : further) {
            assertThat(LocalDate.parse(appliedDate(user, application))).isBetween(before, LocalDate.now());
        }
    }

    @Test
    void theAppliedDateIsTheDayWhereTheUserIs() throws Exception {
        Account user = register();
        // 26 hours apart, so the two are never on the same date, whatever the server's own is
        for (String zone : List.of("Pacific/Kiritimati", "Etc/GMT+12")) {
            LocalDate before = LocalDate.now(ZoneId.of(zone));

            // every way an application comes to count as sent: created, moved, edited and imported
            long created = number(
                    body(sendJson(
                                    user,
                                    post("/api/applications").header("X-Time-Zone", zone),
                                    "{\"companyName\":\"Acme\",\"roleTitle\":\"A\",\"status\":\"APPLIED\"}")
                            .andExpect(status().isCreated())),
                    "$.id");
            long moved = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"B\"}");
            sendJson(
                            user,
                            patch("/api/applications/{id}/status", moved).header("X-Time-Zone", zone),
                            "{\"status\":\"APPLIED\"}")
                    .andExpect(status().isOk());
            long edited = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"C\"}");
            sendJson(
                            user,
                            put("/api/applications/{id}", edited).header("X-Time-Zone", zone),
                            "{\"companyName\":\"Acme\",\"roleTitle\":\"C\",\"status\":\"APPLIED\"}")
                    .andExpect(status().isOk());
            String role = "Imported in " + zone;
            String file = "Company,Role title,Status\nAcme,%s,Applied\n".formatted(role);
            send(
                            user,
                            multipart("/api/imports")
                                    .file(new MockMultipartFile(
                                            "file", "a.csv", "text/csv", file.getBytes(StandardCharsets.UTF_8)))
                                    .header("X-Time-Zone", zone))
                    .andExpect(status().isCreated());
            long imported = number(
                    body(send(user, get("/api/applications").param("search", role))),
                    "$.content[0].id");

            LocalDate after = LocalDate.now(ZoneId.of(zone));
            for (long application : List.of(created, moved, edited, imported)) {
                assertThat(LocalDate.parse(appliedDate(user, application)))
                        .as(zone)
                        .isBetween(before, after);
            }
        }
    }

    @Test
    void aTimeZoneNobodyKnowsLeavesTheServersDate() throws Exception {
        Account user = register();
        LocalDate before = LocalDate.now();

        long application = number(
                body(sendJson(
                                user,
                                post("/api/applications").header("X-Time-Zone", "Mars/Olympus_Mons"),
                                "{\"companyName\":\"Acme\",\"roleTitle\":\"A\",\"status\":\"APPLIED\"}")
                        .andExpect(status().isCreated())),
                "$.id");

        assertThat(LocalDate.parse(appliedDate(user, application))).isBetween(before, LocalDate.now());
    }

    @Test
    void movingACardRecordsItsHistoryAndSetsTheAppliedDateOnce() throws Exception {
        Account user = register();
        LocalDate before = LocalDate.now();
        long application = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"Engineer\"}");
        long company = number(fetch(user, "/api/applications/" + application), "$.companyId");

        move(user, application, "APPLIED", null)
                .andExpect(jsonPath("$.status").value("APPLIED"))
                .andExpect(jsonPath("$.count").value(1))
                .andExpect(jsonPath("$.applications[0].id").value((int) application));
        String sentOn = appliedDate(user, application);
        move(user, application, "BOOKMARKED", null);
        // a change of stage in the edit form is a move too
        sendJson(user, put("/api/applications/{id}", application), """
                {"companyId":%d,"roleTitle":"Engineer","status":"INTERVIEWING","appliedDate":"%s"}
                """.formatted(company, sentOn))
                .andExpect(status().isOk());

        assertThat(LocalDate.parse(sentOn)).isBetween(before, LocalDate.now());
        assertThat(appliedDate(user, application)).isEqualTo(sentOn);
        String history = fetch(user, "/api/applications/" + application + "/history");
        assertThat(FlowTest.<List<String>>read(history, "$[*].toStatus"))
                .containsExactly("BOOKMARKED", "APPLIED", "BOOKMARKED", "INTERVIEWING");
        assertThat(FlowTest.<List<String>>read(history, "$[*].fromStatus"))
                .containsExactly(null, "BOOKMARKED", "APPLIED", "BOOKMARKED");
    }

    @Test
    void cardsKeepTheirPlaceInAColumn() throws Exception {
        Account user = register();
        long a = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"A\"}");
        long b = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"B\"}");
        long c = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"C\"}");
        assertThat(column(user, 0)).containsExactly((int) a, (int) b, (int) c);

        move(user, c, "BOOKMARKED", 0);

        assertThat(column(user, 0)).containsExactly((int) c, (int) a, (int) b);
        String board = fetch(user, "/api/applications/board");
        assertThat(FlowTest.<List<Integer>>read(board, "$[0].applications[*].sortOrder"))
                .containsExactly(0, 1, 2);
        assertThat(FlowTest.<List<String>>read(board, "$[*].status"))
                .containsExactly("BOOKMARKED", "APPLIED", "INTERVIEWING", "OFFER_RECEIVED", "REJECTED", "WITHDRAWN");
        // moving within a column is not a change of stage
        assertThat(FlowTest.<List<Object>>read(fetch(user, "/api/applications/" + c + "/history"), "$[*]"))
                .hasSize(1);
    }

    @Test
    void theListCanBeFilteredSortedAndPaged() throws Exception {
        Account user = register();
        createApplication(user, """
                {"companyName":"Zeta","roleTitle":"Backend","status":"APPLIED","appliedDate":"2026-01-10"}""");
        createApplication(user, "{\"companyName\":\"Alpha\",\"roleTitle\":\"Frontend\"}");
        createApplication(user, """
                {"companyName":"Alpha","roleTitle":"Data","status":"INTERVIEWING","appliedDate":"2026-03-05",
                 "location":"Austin, TX"}""");
        long alpha = number(fetch(user, "/api/companies"), "$.content[0].id");

        assertThat(roles(user, "status=APPLIED")).containsExactly("Backend");
        assertThat(roles(user, "search=front")).containsExactly("Frontend");
        assertThat(roles(user, "search=austin")).containsExactly("Data");
        assertThat(roles(user, "search=alpha")).containsExactlyInAnyOrder("Frontend", "Data");
        // what would be wildcards in the database are searched for as typed
        for (String wildcard : List.of("%", "_")) {
            String found = body(send(user, get("/api/applications").param("search", wildcard))
                    .andExpect(status().isOk()));
            assertThat(FlowTest.<List<String>>read(found, "$.content[*].roleTitle"))
                    .as(wildcard)
                    .isEmpty();
        }
        assertThat(roles(user, "companyId=" + alpha)).containsExactlyInAnyOrder("Frontend", "Data");
        assertThat(roles(user, "appliedFrom=2026-02-01")).containsExactly("Data");
        assertThat(roles(user, "appliedTo=2026-02-01")).containsExactly("Backend");
        assertThat(roles(user, "sortBy=roleTitle&ascending=true")).containsExactly("Backend", "Data", "Frontend");
        assertThat(roles(user, "sortBy=company.name&ascending=false")).first().isEqualTo("Backend");
        // the default order is the most recently changed first
        assertThat(roles(user, "size=10")).containsExactly("Data", "Frontend", "Backend");

        String firstPage = fetch(user, "/api/applications?size=2");
        assertThat(FlowTest.<Integer>read(firstPage, "$.totalElements")).isEqualTo(3);
        assertThat(FlowTest.<Integer>read(firstPage, "$.totalPages")).isEqualTo(2);
        send(user, get("/api/applications?sortBy=user.hashedPassword")).andExpect(status().isBadRequest());
        send(user, get("/api/applications?appliedFrom=2026-02-01&appliedTo=2026-01-01"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aCompanyCanBeDeletedOnlyOnceItsApplicationsAreGone() throws Exception {
        Account user = register();
        long application = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"Engineer\"}");
        long company = number(fetch(user, "/api/applications/" + application), "$.companyId");

        send(user, delete("/api/companies/{id}", company)).andExpect(status().isConflict());
        send(user, delete("/api/applications/{id}", application)).andExpect(status().isNoContent());

        send(user, get("/api/applications/{id}", application)).andExpect(status().isNotFound());
        send(user, delete("/api/companies/{id}", company)).andExpect(status().isNoContent());
    }

    private ResultActions move(Account user, long application, String stage, Integer position) throws Exception {
        return sendJson(user, patch("/api/applications/{id}/status", application), """
                {"status":"%s","sortOrder":%s}
                """.formatted(stage, position))
                .andExpect(status().isOk());
    }

    private String appliedDate(Account user, long application) throws Exception {
        return read(fetch(user, "/api/applications/" + application), "$.appliedDate");
    }

    private List<Integer> column(Account user, int index) throws Exception {
        return read(fetch(user, "/api/applications/board"), "$[" + index + "].applications[*].id");
    }

    private List<String> roles(Account user, String query) throws Exception {
        return read(fetch(user, "/api/applications?" + query), "$.content[*].roleTitle");
    }
}
