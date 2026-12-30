package com.careercrack.careercrack.security;

import static org.junit.jupiter.api.Assertions.assertTimeout;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.support.ApiTest;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/** CVE-2026-89407: older versions of the JSON library need ever longer to refuse a long, almost numeric text. */
class LongNumberTest extends ApiTest {

    @Test
    void aLongTextThatIsAlmostANumberIsRefusedQuickly() throws Exception {
        Account user = register();
        // digits followed by a letter is what made the old check backtrack
        String body = """
                {"companyName":"Acme","roleTitle":"Engineer","salaryMin":"%sx"}
                """.formatted("1".repeat(40_000));

        assertTimeout(
                Duration.ofSeconds(3),
                () -> mockMvc.perform(post("/api/applications")
                                .header("Authorization", user.bearer())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(body))
                        .andExpect(status().isBadRequest()));
    }
}
