package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.careercrack.careercrack.support.ApiTest;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/**
 * Registering and logging in need no token, so anyone can send them anything. A file sent there must not be taken in
 * and stored before the request is turned away. The size limit is made tiny, so that reading the file would show.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.servlet.multipart.max-request-size=1KB")
class PublicUploadTest extends ApiTest {

    @LocalServerPort
    private int port;

    @Test
    void aFileSentToTheLoginIsNotRead() throws Exception {
        String form = "--x\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.txt\"\r\n\r\n"
                + "a".repeat(2_000) + "\r\n--x--\r\n";
        HttpRequest post = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/auth/login"))
                .header("Content-Type", "multipart/form-data; boundary=x")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();

        HttpResponse<String> answer = HttpClient.newHttpClient().send(post, HttpResponse.BodyHandlers.ofString());

        // "log in first", which is decided without reading it, and not "too large"
        assertThat(answer.statusCode()).isEqualTo(401);
    }
}
