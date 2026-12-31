package com.careercrack.careercrack.flows;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ProblemFlowTest extends FlowTest {

    @Test
    void aProblemCanBeWrittenDownReadChangedAndDeleted() throws Exception {
        Account user = register();

        String created = body(sendJson(user, post("/api/problems"), """
                {"categoryId":%d,"title":"  Two Sum  ","status":"solved","difficulty":"Easy",
                 "tags":[" Flow  Test One ","flow test two"],"code":"  x = 1","codeLanguage":"python"}
                """.formatted(categoryId()))
                .andExpect(status().isCreated()));
        long id = number(created, "$.id");
        String problem = fetch(user, "/api/problems/" + id);

        for (String answer : List.of(created, problem)) {
            assertThat(number(answer, "$.userId")).isEqualTo(user.id().longValue());
            assertThat(FlowTest.<String>read(answer, "$.title")).isEqualTo("Two Sum");
            assertThat(FlowTest.<String>read(answer, "$.categoryName")).isEqualTo("LEETCODE");
            assertThat(FlowTest.<String>read(answer, "$.status")).isEqualTo("SOLVED");
            assertThat(FlowTest.<String>read(answer, "$.code")).isEqualTo("  x = 1");
            assertThat(FlowTest.<List<String>>read(answer, "$.tags"))
                    .containsExactlyInAnyOrder("flow test one", "flow test two");
        }

        sendJson(user, put("/api/problems/{id}", id), """
                {"status":"review","category":"BEHAVIORAL"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REVIEW"))
                .andExpect(jsonPath("$.categoryName").value("BEHAVIORAL"))
                .andExpect(jsonPath("$.title").value("Two Sum"));
        sendJson(user, put("/api/problems/{id}", id), """
                {"status":"nonsense"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("Unknown status 'nonsense'. Use one of: TODO, ATTEMPTED, SOLVED, REVIEW, MASTERED"));

        send(user, delete("/api/problems/{id}/tags", id).param("name", "Flow Test One"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tags.length()").value(1));
        send(user, delete("/api/problems/{id}/tags", id).param("name", "flow test one"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("The problem does not have the tag 'flow test one'"));
        assertThat(FlowTest.<List<String>>read(fetch(user, "/api/tags"), "$[*].name"))
                .contains("flow test one", "flow test two");

        send(user, delete("/api/problems/{id}", id)).andExpect(status().isNoContent());
        send(user, get("/api/problems/{id}", id))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Problem not found"));
        send(user, delete("/api/problems/{id}", id))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Problem not found"));
    }

    @Test
    void problemsAreListedAPageAtATime() throws Exception {
        Account user = register();
        for (String title : List.of("First problem", "Second problem", "Third problem")) {
            sendJson(user, post("/api/problems"), """
                    {"categoryId":%d,"title":"%s"}
                    """.formatted(categoryId(), title))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.status").value("TODO"));
        }

        String page = fetch(user, "/api/problems?size=2&page=1&sortBy=title&ascending=true");

        assertThat(FlowTest.<List<String>>read(page, "$.content[*].title")).containsExactly("Third problem");
        assertThat(number(page, "$.number")).isEqualTo(1);
        assertThat(number(page, "$.size")).isEqualTo(2);
        assertThat(number(page, "$.totalElements")).isEqualTo(3);
        assertThat(number(page, "$.totalPages")).isEqualTo(2);
        assertThat(FlowTest.<Boolean>read(page, "$.first")).isFalse();
        assertThat(FlowTest.<Boolean>read(page, "$.last")).isTrue();
        // the same shape as every other list
        assertThat(FlowTest.<Map<String, Object>>read(page, "$"))
                .containsOnlyKeys("content", "number", "size", "totalElements", "totalPages", "first", "last");
    }

    @Test
    void aStatusCannotBeBlankedOut() throws Exception {
        Account user = register();
        long problem = number(
                body(sendJson(user, post("/api/problems"), """
                {"categoryId":%d,"title":"Kept status","status":"solved"}
                """.formatted(categoryId()))
                        .andExpect(status().isCreated())),
                "$.id");

        for (String blank : List.of("    ", "\u2003\u2003\u2003\u2003")) {
            sendJson(user, put("/api/problems/{id}", problem), "{\"status\":\"" + blank + "\"}")
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors.status").value("Status cannot be blank"));
        }

        assertThat(FlowTest.<String>read(fetch(user, "/api/problems/" + problem), "$.status"))
                .isEqualTo("SOLVED");
    }

    @Test
    void aLinkCanBeSavedWithAProblem() throws Exception {
        Account user = register();
        long problem = number(
                body(sendJson(user, post("/api/problems"), """
                {"categoryId":%d,"title":"Linked problem"}
                """.formatted(categoryId()))
                        .andExpect(status().isCreated())),
                "$.id");

        sendJson(user, post("/api/problem-resources"), """
                {"problemId":%d,"resourceType":"video","url":"https://example.com/walk","description":"Walkthrough"}
                """.formatted(problem))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.problemId").value(problem))
                .andExpect(jsonPath("$.resourceType").value("video"))
                .andExpect(jsonPath("$.url").value("https://example.com/walk"))
                .andExpect(jsonPath("$.description").value("Walkthrough"));
    }
}
