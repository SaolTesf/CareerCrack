package com.careercrack.careercrack.flows;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.support.ApiTest;
import com.jayway.jsonpath.JsonPath;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.util.FileSystemUtils;

/**
 * Whole flows as the website drives them: only HTTP requests and JSON answers, against a real database. They name
 * no service, entity or DTO, so they keep passing when classes move.
 */
abstract class FlowTest extends ApiTest {

    private static Path documents;

    // uploaded files go to a folder of their own, which is removed afterwards
    @DynamicPropertySource
    static void storeDocumentsInATemporaryFolder(DynamicPropertyRegistry registry) throws IOException {
        if (documents == null) {
            documents = Files.createTempDirectory("careercrack-flow-documents");
        }
        registry.add("app.storage.directory", documents::toString);
    }

    @AfterAll
    static void emptyTheDocumentFolder() throws IOException {
        // the folder itself stays, because the application that other test classes share keeps writing to it
        if (documents != null) {
            try (var files = Files.list(documents)) {
                for (Path file : files.toList()) {
                    FileSystemUtils.deleteRecursively(file);
                }
            }
        }
    }

    protected ResultActions send(Account user, AbstractMockHttpServletRequestBuilder<?> request) throws Exception {
        return mockMvc.perform(request.header(HttpHeaders.AUTHORIZATION, user.bearer()));
    }

    protected ResultActions sendJson(Account user, AbstractMockHttpServletRequestBuilder<?> request, String body)
            throws Exception {
        return send(user, request.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    protected static String body(ResultActions result) throws Exception {
        return result.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    protected String fetch(Account user, String path) throws Exception {
        return body(send(user, get(path)).andExpect(status().isOk()));
    }

    protected static <T> T read(String json, String path) {
        return JsonPath.read(json, path);
    }

    protected static long number(String json, String path) {
        return ((Number) JsonPath.read(json, path)).longValue();
    }

    // every creating endpoint answers 201 with the new record
    private long created(Account user, String path, String json) throws Exception {
        return number(body(sendJson(user, post(path), json).andExpect(status().isCreated())), "$.id");
    }

    protected long createCompany(Account user, String name) throws Exception {
        return created(user, "/api/companies", """
                {"name":"%s"}
                """.formatted(name));
    }

    protected long createContact(Account user, long companyId, String name) throws Exception {
        return created(user, "/api/contacts", """
                {"companyId":%d,"name":"%s"}
                """.formatted(companyId, name));
    }

    protected long createApplication(Account user, String json) throws Exception {
        return created(user, "/api/applications", json);
    }

    protected long createEvent(Account user, long applicationId, String title, String eventAt) throws Exception {
        return created(user, "/api/applications/" + applicationId + "/events", """
                {"eventType":"INTERVIEW","title":"%s","eventAt":"%s"}
                """.formatted(title, eventAt));
    }

    protected static byte[] pdf(String text) {
        return ("%PDF-1.7\n" + text).getBytes(StandardCharsets.UTF_8);
    }

    protected ResultActions upload(Account user, String fileName, byte[] content, String docType, String name)
            throws Exception {
        return send(
                user,
                multipart("/api/documents")
                        .file(new MockMultipartFile("file", fileName, "application/octet-stream", content))
                        .param("docType", docType)
                        .param("name", name));
    }

    protected long uploadDocument(Account user, String docType, String name) throws Exception {
        return number(
                body(upload(user, name + ".pdf", pdf(name), docType, name).andExpect(status().isCreated())), "$.id");
    }

    protected ResultActions importFile(Account user, String fileName, byte[] content, boolean skipDuplicates)
            throws Exception {
        return send(
                user,
                multipart("/api/imports")
                        .file(new MockMultipartFile("file", fileName, "application/octet-stream", content))
                        .param("skipDuplicates", String.valueOf(skipDuplicates)));
    }

    protected String importCsv(Account user, String csv) throws Exception {
        return body(importFile(user, "applications.csv", csv.getBytes(StandardCharsets.UTF_8), true)
                .andExpect(status().isCreated()));
    }

    // categories come with the database, and no endpoint lists them
    protected long categoryId() {
        return jdbc.sql("SELECT min(id) FROM careercrack.problem_categories")
                .query(Long.class)
                .single();
    }
}
