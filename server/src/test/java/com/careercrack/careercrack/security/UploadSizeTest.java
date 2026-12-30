package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.careercrack.careercrack.support.ApiTest;
import com.jayway.jsonpath.JsonPath;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/** Upload sizes are only checked by a started server, so this sends real requests to one. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class UploadSizeTest extends ApiTest {

    private static final int TEN_MEGABYTES = 10 * 1024 * 1024;
    private static final String BOUNDARY = "upload-size-test";

    private final HttpClient client = HttpClient.newHttpClient();

    @LocalServerPort
    private int port;

    @Test
    void aDocumentOfTenMegabytesCanBeUploaded() throws Exception {
        Account user = register();

        HttpResponse<String> answer = upload(user, TEN_MEGABYTES);

        assertThat(answer.statusCode()).isEqualTo(201);
        Number id = JsonPath.read(answer.body(), "$.id");
        // also removes the stored file
        client.send(request(user, "/api/documents/" + id).DELETE().build(), HttpResponse.BodyHandlers.discarding());
    }

    @Test
    void aLargerDocumentIsRefused() throws Exception {
        HttpResponse<String> answer = upload(register(), TEN_MEGABYTES + 1);

        assertThat(answer.statusCode()).isEqualTo(413);
        assertThat(answer.body()).contains("\"error\":\"Payload Too Large\"", "The uploaded file is too large");
    }

    @Test
    void aSpreadsheetCanBeImported() throws Exception {
        Account user = register();
        ByteArrayOutputStream form = new ByteArrayOutputStream();
        part(
                form,
                "name=\"file\"; filename=\"applications.csv\"",
                "Company,Role title\nAcme,Engineer\n".getBytes(StandardCharsets.US_ASCII));

        HttpResponse<String> answer = send(user, "/api/imports", form);

        assertThat(answer.statusCode()).isEqualTo(201);
        assertThat((Integer) JsonPath.read(answer.body(), "$.importedRows")).isEqualTo(1);
    }

    private HttpRequest.Builder request(Account user, String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Authorization", user.bearer());
    }

    // sent with its length known up front, as a browser sends a form with a file
    private HttpResponse<String> upload(Account user, int size) throws IOException, InterruptedException {
        byte[] content = new byte[size];
        byte[] start = "%PDF-1.7\n".getBytes(StandardCharsets.US_ASCII);
        System.arraycopy(start, 0, content, 0, start.length);

        ByteArrayOutputStream form = new ByteArrayOutputStream();
        part(form, "name=\"file\"; filename=\"resume.pdf\"", content);
        part(form, "name=\"docType\"", "RESUME".getBytes(StandardCharsets.US_ASCII));
        part(form, "name=\"name\"", "Resume".getBytes(StandardCharsets.US_ASCII));

        return send(user, "/api/documents", form);
    }

    private HttpResponse<String> send(Account user, String path, ByteArrayOutputStream form)
            throws IOException, InterruptedException {
        form.write(("--" + BOUNDARY + "--\r\n").getBytes(StandardCharsets.US_ASCII));
        HttpRequest post = request(user, path)
                .header("Content-Type", "multipart/form-data; boundary=" + BOUNDARY)
                .POST(HttpRequest.BodyPublishers.ofByteArray(form.toByteArray()))
                .build();
        return client.send(post, HttpResponse.BodyHandlers.ofString());
    }

    private static void part(ByteArrayOutputStream form, String disposition, byte[] content) throws IOException {
        form.write(("--" + BOUNDARY + "\r\nContent-Disposition: form-data; " + disposition + "\r\n\r\n")
                .getBytes(StandardCharsets.US_ASCII));
        form.write(content);
        form.write("\r\n".getBytes(StandardCharsets.US_ASCII));
    }
}
