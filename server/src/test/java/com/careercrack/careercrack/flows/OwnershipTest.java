package com.careercrack.careercrack.flows;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * One user has data of every kind, and another tries to reach it by its ids. Every request is refused, none of the
 * victim's data changes, and no list, search, export or backup of the attacker shows any of it.
 */
class OwnershipTest extends FlowTest {

    private static final String EVENT_AT = "2030-01-15T10:00:00Z";

    /** A request that uses somebody else's id, and the status that refuses it. */
    private record Attempt(String method, String path, String json, int refusal) {}

    // the ids of one user's records
    private record Records(
            long company,
            long contact,
            long application,
            long event,
            long note,
            long document,
            long problem,
            long importJob) {}

    @Test
    void anotherUsersIdsAreRefusedAndTheirDataStaysAsItWas() throws Exception {
        Account victim = register();
        Account attacker = register();
        // every piece of the victim's data carries this, so that it can be looked for in what the attacker gets back
        String marker = "secret" + uniqueName();
        Records theirs = fill(victim, marker);
        Records own = fill(attacker, "own" + uniqueName());

        List<Attempt> attempts = attempts(victim, theirs, own);
        String before = snapshot(victim);
        byte[] fileBefore = download(victim, theirs.document());

        List<String> wrong = new ArrayList<>();
        for (Attempt attempt : attempts) {
            int anonymous =
                    mockMvc.perform(build(attempt)).andReturn().getResponse().getStatus();
            int attacked = mockMvc.perform(build(attempt).header(HttpHeaders.AUTHORIZATION, attacker.bearer()))
                    .andReturn()
                    .getResponse()
                    .getStatus();
            if (anonymous != 401 || attacked != attempt.refusal()) {
                wrong.add(attempt.method() + " " + attempt.path() + " -> " + anonymous + " without a token, " + attacked
                        + " as another user (expected 401 and " + attempt.refusal() + ")");
            }
        }

        assertThat(wrong).isEmpty();
        assertThat(attempts).hasSize(52);
        assertThat(snapshot(victim)).isEqualTo(before);
        assertThat(download(victim, theirs.document())).isEqualTo(fileBefore);
    }

    @Test
    void listsSearchesExportsAndBackupsShowOnlyOnesOwnData() throws Exception {
        Account victim = register();
        Account attacker = register();
        String marker = "secret" + uniqueName();
        fill(victim, marker);
        fill(attacker, "own" + uniqueName());

        List<String> paths = List.of(
                "/api/applications",
                "/api/applications/board",
                "/api/applications?search=" + marker,
                "/api/companies",
                "/api/companies/search?q=" + marker,
                "/api/contacts",
                "/api/events?from=2030-01-01T00:00:00Z&to=2030-02-01T00:00:00Z",
                "/api/dashboard",
                "/api/documents",
                "/api/problems?size=100",
                "/api/imports",
                "/api/export/applications?format=csv",
                "/api/export/backup");
        for (String path : paths) {
            assertThat(fetch(victim, path)).as("the victim's own %s", path).contains(marker);
            // a search echoes nothing back, so finding nothing is the whole point
            assertThat(fetch(attacker, path)).as("the attacker's %s", path).doesNotContain(marker);
        }
    }

    private List<Attempt> attempts(Account victim, Records v, Records own) {
        String application = "/api/applications/" + v.application();
        String throughOwn = "/api/applications/" + own.application();
        String profile = """
                {"firstName":"Taken","lastName":"Over","email":"taken@test.example"}""";
        String event = """
                {"eventType":"INTERVIEW","title":"Intruder","eventAt":"%s"}""".formatted(EVENT_AT);
        String note = """
                {"title":"Intruder"}""";

        return List.of(
                new Attempt("GET", "/api/users/" + victim.id(), null, 404),
                new Attempt("PUT", "/api/users/" + victim.id(), profile, 404),
                // no request deletes an account by its number
                new Attempt("DELETE", "/api/users/" + victim.id(), null, 405),
                new Attempt("GET", "/api/companies/" + v.company(), null, 404),
                new Attempt("PUT", "/api/companies/" + v.company(), "{\"name\":\"Taken\"}", 404),
                new Attempt("DELETE", "/api/companies/" + v.company(), null, 404),
                new Attempt("GET", "/api/companies/" + v.company() + "/contacts", null, 404),
                new Attempt("POST", "/api/contacts", """
                        {"companyId":%d,"name":"Intruder"}""".formatted(v.company()), 404),
                new Attempt("PUT", "/api/contacts/" + own.contact(), """
                        {"companyId":%d,"name":"Mine"}""".formatted(v.company()), 404),
                new Attempt("GET", "/api/contacts/" + v.contact(), null, 404),
                new Attempt("PUT", "/api/contacts/" + v.contact(), """
                        {"companyId":%d,"name":"Taken"}""".formatted(own.company()), 404),
                new Attempt("DELETE", "/api/contacts/" + v.contact(), null, 404),
                new Attempt("GET", application, null, 404),
                new Attempt("PUT", application, """
                        {"companyId":%d,"roleTitle":"Taken"}""".formatted(own.company()), 404),
                new Attempt("DELETE", application, null, 404),
                new Attempt("PATCH", application + "/status", "{\"status\":\"REJECTED\"}", 404),
                new Attempt("GET", application + "/history", null, 404),
                new Attempt("PUT", application + "/contacts", "{\"contactIds\":[]}", 404),
                new Attempt("PUT", application + "/documents", "{\"documentIds\":[]}", 404),
                new Attempt("PUT", throughOwn + "/contacts", "{\"contactIds\":[%d]}".formatted(v.contact()), 404),
                new Attempt("PUT", throughOwn + "/documents", "{\"documentIds\":[%d]}".formatted(v.document()), 404),
                new Attempt("POST", "/api/applications", """
                        {"companyId":%d,"roleTitle":"Intruder"}""".formatted(v.company()), 404),
                new Attempt("PUT", throughOwn, """
                        {"companyId":%d,"roleTitle":"Mine"}""".formatted(v.company()), 404),
                new Attempt("GET", application + "/events", null, 404),
                new Attempt("GET", application + "/events/" + v.event(), null, 404),
                new Attempt("POST", application + "/events", event, 404),
                new Attempt("PUT", application + "/events/" + v.event(), event, 404),
                new Attempt("DELETE", application + "/events/" + v.event(), null, 404),
                new Attempt("PATCH", "/api/events/" + v.event() + "/complete", null, 404),
                new Attempt("GET", throughOwn + "/events/" + v.event(), null, 404),
                new Attempt("PUT", throughOwn + "/events/" + v.event(), event, 404),
                new Attempt("DELETE", throughOwn + "/events/" + v.event(), null, 404),
                new Attempt("GET", application + "/activities", null, 404),
                new Attempt("GET", application + "/activities/" + v.note(), null, 404),
                new Attempt("POST", application + "/activities", note, 404),
                new Attempt("PUT", application + "/activities/" + v.note(), note, 404),
                new Attempt("DELETE", application + "/activities/" + v.note(), null, 404),
                new Attempt("GET", throughOwn + "/activities/" + v.note(), null, 404),
                new Attempt("PUT", throughOwn + "/activities/" + v.note(), note, 404),
                new Attempt("DELETE", throughOwn + "/activities/" + v.note(), null, 404),
                new Attempt("POST", throughOwn + "/activities", """
                        {"title":"Intruder","eventId":%d}""".formatted(v.event()), 400),
                new Attempt("GET", "/api/documents/" + v.document(), null, 404),
                new Attempt("GET", "/api/documents/" + v.document() + "/download", null, 404),
                new Attempt("PUT", "/api/documents/" + v.document(), "{\"name\":\"Taken\"}", 404),
                new Attempt("DELETE", "/api/documents/" + v.document(), null, 404),
                new Attempt("GET", "/api/problems/" + v.problem(), null, 404),
                new Attempt("PUT", "/api/problems/" + v.problem(), "{\"title\":\"Taken over\"}", 404),
                new Attempt("DELETE", "/api/problems/" + v.problem(), null, 404),
                new Attempt("DELETE", "/api/problems/" + v.problem() + "/tags?name=graph", null, 404),
                new Attempt("POST", "/api/problem-resources", """
                        {"problemId":%d,"url":"https://example.com/intruder"}""".formatted(v.problem()), 404),
                new Attempt("GET", "/api/imports/" + v.importJob(), null, 404),
                new Attempt("DELETE", "/api/imports/" + v.importJob(), null, 404));
    }

    private static MockHttpServletRequestBuilder build(Attempt attempt) {
        MockHttpServletRequestBuilder builder = request(HttpMethod.valueOf(attempt.method()), attempt.path());
        return attempt.json() == null
                ? builder
                : builder.contentType(MediaType.APPLICATION_JSON).content(attempt.json());
    }

    // one record of every kind, each carrying the marker
    private Records fill(Account user, String marker) throws Exception {
        long company = createCompany(user, marker + " company");
        long contact = createContact(user, company, marker + " contact");
        long application = createApplication(user, """
                {"companyId":%d,"roleTitle":"%s role","status":"APPLIED"}
                """.formatted(company, marker));
        long event = createEvent(user, application, marker + " event", EVENT_AT);
        long note = number(
                body(sendJson(
                                user,
                                request(HttpMethod.POST, "/api/applications/" + application + "/activities"),
                                """
                {"title":"%s note","eventId":%d}
                """.formatted(marker, event))
                        .andExpect(status().isCreated())),
                "$.id");
        long document = uploadDocument(user, "RESUME", marker + " resume");
        sendJson(
                        user,
                        request(HttpMethod.PUT, "/api/applications/" + application + "/contacts"),
                        "{\"contactIds\":[%d]}".formatted(contact))
                .andExpect(status().isOk());
        long problem = number(
                body(sendJson(user, request(HttpMethod.POST, "/api/problems"), """
                {"categoryId":%d,"title":"%s problem","tags":["graph"]}
                """.formatted(categoryId(), marker))
                        .andExpect(status().isCreated())),
                "$.id");
        sendJson(user, request(HttpMethod.POST, "/api/problem-resources"), """
                {"problemId":%d,"url":"https://example.com/%s"}
                """.formatted(problem, marker))
                .andExpect(status().isCreated());
        long importJob = number(
                body(importFile(
                                user,
                                marker + ".csv",
                                ("Company,Role title\n" + marker + " imported,Engineer\n")
                                        .getBytes(StandardCharsets.UTF_8),
                                true)
                        .andExpect(status().isCreated())),
                "$.id");
        return new Records(company, contact, application, event, note, document, problem, importJob);
    }

    // everything the user has, as they see it themselves
    private String snapshot(Account user) throws Exception {
        String backup = JsonPath.parse(fetch(user, "/api/export/backup"))
                .delete("$.exportedAt")
                .jsonString();
        return String.join(
                "\n",
                backup,
                fetch(user, "/api/users/" + user.id()),
                fetch(user, "/api/documents"),
                fetch(user, "/api/problems?size=100"),
                fetch(user, "/api/imports"));
    }

    private byte[] download(Account user, long document) throws Exception {
        return send(user, get("/api/documents/{id}/download", document))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsByteArray();
    }
}
