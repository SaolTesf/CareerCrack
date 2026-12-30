package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.careercrack.careercrack.support.ApiTest;
import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** What a client sees when the security filters turn a request away, before any controller runs. */
class SecurityErrorReplyTest extends ApiTest {

    @Test
    void aRequestWithoutATokenGetsTheUsualErrorReply() throws Exception {
        assertUnauthorized(get("/api/companies"));
    }

    @Test
    void aRequestWithATokenThatDoesNotCountGetsTheSameReply() throws Exception {
        assertUnauthorized(get("/api/companies").header("Authorization", "Bearer not-a-token"));
    }

    private void assertUnauthorized(MockHttpServletRequestBuilder request) throws Exception {
        MockHttpServletResponse reply = mockMvc.perform(request).andReturn().getResponse();

        assertThat(reply.getStatus()).isEqualTo(401);
        assertThat(reply.getContentType()).isEqualTo("application/json;charset=UTF-8");
        Map<String, Object> body = JsonPath.read(reply.getContentAsString(), "$");
        assertThat(body).containsOnlyKeys("timestamp", "status", "error", "message");
        assertThat(body)
                .containsEntry("status", 401)
                .containsEntry("error", "Unauthorized")
                .containsEntry("message", "Authentication is required");
        assertThat(Instant.parse((String) body.get("timestamp")))
                .isBefore(Instant.now().plusSeconds(1));
    }
}
