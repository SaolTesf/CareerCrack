package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.support.ApiTest;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.web.filter.FormContentFilter;

/** Nobody, signed in or not, can make the server read an endless request. */
class RequestSizeTest extends ApiTest {

    @Test
    void aJsonRequestOfMoreThan1MegabyteIsRefused() throws Exception {
        Account user = register();
        String padded = """
                {"identifier":"%s","password":"%s","padding":"%s"}""";

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(padded.formatted(user.username(), PASSWORD, "x".repeat(900_000))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(padded.formatted(user.username(), PASSWORD, "x".repeat(2_000_000))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void noFilterReadsAFormBodyBeforeTheRequestIsChecked() {
        // Spring's filter for form bodies on PUT, PATCH and DELETE has no size limit, and no controller reads forms
        assertThat(context.getBeansOfType(FormContentFilter.class)).isEmpty();
    }

    @Test
    void anEmailAddressThatDoesNotFitIsAFieldError() throws Exception {
        String label = "b".repeat(63) + ".";
        // 260 characters, each part of a length that an address may have
        String email = "a".repeat(64) + "@" + label.repeat(3) + "com";

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {"firstName":"Test","lastName":"User","username":"%s","email":"%s","plainPassword":"%s"}
                        """.formatted(uniqueName(), email, PASSWORD)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.email").value("Email must be at most 255 characters"));
    }
}
