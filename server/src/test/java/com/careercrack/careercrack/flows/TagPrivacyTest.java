package com.careercrack.careercrack.flows;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;

/** A tag that somebody typed is theirs alone. The standard ones are for everybody. */
class TagPrivacyTest extends FlowTest {

    private static final List<String> STANDARD = List.of(
            "Array",
            "String",
            "Hash Table",
            "Dynamic Programming",
            "Math",
            "Sorting",
            "Greedy",
            "Depth-First Search",
            "Binary Search",
            "Tree",
            "Graph",
            "Backtracking",
            "Stack",
            "Queue",
            "Linked List",
            "Two Pointers",
            "Sliding Window");

    @Test
    void aTagTypedByOneUserIsNotListedForAnother() throws Exception {
        Account author = register();
        Account other = register();
        String typed = "only mine " + uniqueName();

        createProblem(author, typed, "graph");

        assertThat(tagsOf(author)).containsExactlyInAnyOrderElementsOf(withStandard(typed));
        assertThat(tagsOf(other)).containsExactlyInAnyOrderElementsOf(STANDARD);
    }

    @Test
    void somebodyWhoTypesTheSameTagSeesItToo() throws Exception {
        Account first = register();
        Account second = register();
        String typed = "both of us " + uniqueName();

        createProblem(first, typed);
        createProblem(second, typed);

        assertThat(tagsOf(first)).containsExactlyInAnyOrderElementsOf(withStandard(typed));
        assertThat(tagsOf(second)).containsExactlyInAnyOrderElementsOf(withStandard(typed));
    }

    @Test
    void aTagThatIsOnNoProblemAnyMoreLeavesTheList() throws Exception {
        Account user = register();
        String typed = "for a while " + uniqueName();
        long problem = createProblem(user, typed);

        send(user, delete("/api/problems/{id}/tags", problem).param("name", typed))
                .andExpect(status().isOk());

        assertThat(tagsOf(user)).containsExactlyInAnyOrderElementsOf(STANDARD);
    }

    private static List<String> withStandard(String typed) {
        return java.util.stream.Stream.concat(STANDARD.stream(), java.util.stream.Stream.of(typed))
                .toList();
    }

    private List<String> tagsOf(Account user) throws Exception {
        return read(fetch(user, "/api/tags"), "$[*].name");
    }

    private long createProblem(Account user, String... tags) throws Exception {
        return number(
                body(sendJson(user, post("/api/problems"), """
                        {"categoryId":%d,"title":"Tagged problem","tags":["%s"]}
                        """.formatted(categoryId(), String.join("\",\"", tags)))
                        .andExpect(status().isCreated())),
                "$.id");
    }
}
