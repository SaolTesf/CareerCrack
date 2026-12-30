package com.careercrack.careercrack.common;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

class SecurityErrorWriterTest {

    @Test
    void writesTheStatusAndItsNameWithTheMessage() throws Exception {
        MockHttpServletResponse reply = new MockHttpServletResponse();

        new SecurityErrorWriter(JsonMapper.builder().build())
                .write(reply, HttpStatus.FORBIDDEN, "You are not allowed to perform this action");

        assertThat(reply.getStatus()).isEqualTo(403);
        assertThat(reply.getContentType()).isEqualTo("application/json;charset=UTF-8");
        Map<String, Object> body = JsonPath.read(reply.getContentAsString(), "$");
        assertThat(body).containsOnlyKeys("timestamp", "status", "error", "message");
        assertThat(body)
                .containsEntry("status", 403)
                .containsEntry("error", "Forbidden")
                .containsEntry("message", "You are not allowed to perform this action");
    }
}
