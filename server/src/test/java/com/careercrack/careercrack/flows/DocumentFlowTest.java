package com.careercrack.careercrack.flows;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.ResultActions;

/** Upload, versions, attaching to an application, download headers, refused files and the limit of ten. */
class DocumentFlowTest extends FlowTest {

    private static final String DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    @Test
    void uploadingUnderTheSameNameMakesTheNextVersion() throws Exception {
        Account user = register();

        upload(user, "resume.pdf", pdf("first"), "RESUME", "Backend resume")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.contentType").value("application/pdf"))
                .andExpect(jsonPath("$.fileName").value("resume.pdf"));
        upload(user, "resume.pdf", pdf("second"), "RESUME", "Backend resume")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").value(2));
        uploadDocument(user, "COVER_LETTER", "A letter");

        String all = fetch(user, "/api/documents");
        assertThat(FlowTest.<List<String>>read(all, "$[*].name"))
                .containsExactlyInAnyOrder("Backend resume", "Backend resume", "A letter");
        // newest version first
        assertThat(FlowTest.<List<Integer>>read(all, "$[?(@.name == 'Backend resume')].version"))
                .containsExactly(2, 1);
        assertThat(FlowTest.<List<String>>read(fetch(user, "/api/documents?type=COVER_LETTER"), "$[*].name"))
                .containsExactly("A letter");
    }

    @Test
    void aDownloadIsTheUploadedFileSentAsAnAttachmentThatIsNeverCached() throws Exception {
        Account user = register();
        byte[] file = pdf("Ada Lovelace");
        // a path sent with the name is dropped
        long document = number(
                body(upload(user, "C:\\temp\\Ada résumé.pdf", file, "RESUME", "Resume")
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.fileName").value("Ada résumé.pdf"))
                        .andExpect(jsonPath("$.fileSize").value(file.length))),
                "$.id");

        send(user, get("/api/documents/{id}/download", document))
                .andExpect(status().isOk())
                .andExpect(header().string(
                                HttpHeaders.CONTENT_DISPOSITION,
                                allOf(
                                        startsWith("attachment;"),
                                        containsString("filename*=UTF-8''Ada%20r%C3%A9sum%C3%A9.pdf"))))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-cache, no-store, max-age=0, must-revalidate"))
                .andExpect(content().contentType("application/pdf"))
                .andExpect(content().bytes(file));
    }

    @Test
    void anAttachedVersionCannotBeDeletedAndAnApplicationTakesOneResumeAndOneLetter() throws Exception {
        Account user = register();
        long application = createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"Engineer\"}");
        long letter = uploadDocument(user, "COVER_LETTER", "Letter");
        long resume = uploadDocument(user, "RESUME", "Resume");
        long otherResume = uploadDocument(user, "RESUME", "Other resume");

        attach(user, application, resume + "," + otherResume)
                .andExpect(status().isBadRequest())
                .andExpect(
                        jsonPath("$.message").value("An application can have at most one resume and one cover letter"));
        String attached = body(attach(user, application, resume + "," + letter).andExpect(status().isOk()));
        // the resume comes first
        assertThat(FlowTest.<List<String>>read(attached, "$[*].name")).containsExactly("Resume", "Letter");
        assertThat(FlowTest.<List<String>>read(fetch(user, "/api/applications/" + application), "$.documents[*].name"))
                .containsExactly("Resume", "Letter");

        send(user, delete("/api/documents/{id}", resume))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value("This document is attached to an application. Remove it from the application first."));
        attach(user, application, "").andExpect(status().isOk());
        send(user, delete("/api/documents/{id}", resume)).andExpect(status().isNoContent());
        send(user, get("/api/documents/{id}", resume)).andExpect(status().isNotFound());
    }

    @Test
    void onlyPdfAndWordFilesWhoseContentMatchesTheirNameAreTaken() throws Exception {
        Account user = register();
        byte[] html = "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
        byte[] zip = {'P', 'K', 3, 4, 0, 0, 0, 0, 0};
        byte[] oldWord = {(byte) 0xD0, (byte) 0xCF, 0x11, (byte) 0xE0, (byte) 0xA1, (byte) 0xB1, 0x1A, (byte) 0xE1, 0};

        for (String name : List.of("page.html", "image.svg", "program.exe", "noextension")) {
            upload(user, name, html, "OTHER", "x")
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("Only PDF, DOC and DOCX files can be uploaded"));
        }
        upload(user, "fake.pdf", html, "RESUME", "x")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The file is not a PDF, DOC or DOCX document"));
        upload(user, "really-a-pdf.docx", pdf("x"), "RESUME", "x")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The file's content does not match its .docx extension"));
        upload(user, "empty.pdf", new byte[0], "RESUME", "x")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.file").value("A file is required"));

        upload(user, "resume.docx", zip, "RESUME", "Word")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.contentType").value(DOCX_TYPE));
        upload(user, "resume.doc", oldWord, "RESUME", "Old Word")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.contentType").value("application/msword"));
        assertThat(FlowTest.<List<String>>read(fetch(user, "/api/documents"), "$[*].name"))
                .containsExactlyInAnyOrder("Old Word", "Word");
    }

    @Test
    void aUserCanKeepTenDocuments() throws Exception {
        Account user = register();
        long first = uploadDocument(user, "OTHER", "Document 0");
        for (int i = 1; i < 10; i++) {
            uploadDocument(user, "OTHER", "Document " + i);
        }

        upload(user, "one-more.pdf", pdf("x"), "OTHER", "One more")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value("You have reached the limit of 10 documents. Delete some before uploading more."));
        send(user, delete("/api/documents/{id}", first)).andExpect(status().isNoContent());
        upload(user, "one-more.pdf", pdf("x"), "OTHER", "One more").andExpect(status().isCreated());
    }

    @Test
    void renamingKeepsTheVersionAndRefusesOneThatExists() throws Exception {
        Account user = register();
        long resume = uploadDocument(user, "RESUME", "Resume");
        uploadDocument(user, "RESUME", "Taken");

        sendJson(user, put("/api/documents/{id}", resume), "{\"name\":\"Taken\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Version 1 of a document named 'Taken' already exists"));
        sendJson(user, put("/api/documents/{id}", resume), "{\"name\":\"New name\",\"notes\":\"shorter\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("New name"))
                .andExpect(jsonPath("$.notes").value("shorter"))
                .andExpect(jsonPath("$.version").value(1));
    }

    private ResultActions attach(Account user, long application, String ids) throws Exception {
        return sendJson(user, put("/api/applications/{id}/documents", application), "{\"documentIds\":[" + ids + "]}");
    }
}
