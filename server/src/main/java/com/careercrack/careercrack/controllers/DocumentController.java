package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.application.dto.ApplicationDocumentsRequest;
import com.careercrack.careercrack.dtos.DocumentResponse;
import com.careercrack.careercrack.dtos.DocumentUploadRequest;
import com.careercrack.careercrack.dtos.UpdateDocumentRequest;
import com.careercrack.careercrack.enums.DocumentType;
import com.careercrack.careercrack.services.DocumentDownload;
import com.careercrack.careercrack.services.DocumentService;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequestMapping("/api")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    // GET /api/documents, or GET /api/documents?type=RESUME (RESUME, COVER_LETTER or OTHER)
    @GetMapping("/documents")
    public ResponseEntity<List<DocumentResponse>> list(@RequestParam(required = false) DocumentType type) {
        return ResponseEntity.ok(documentService.list(type));
    }

    @GetMapping("/documents/{id}")
    public ResponseEntity<DocumentResponse> get(@PathVariable Long id) {
        return ResponseEntity.ok(documentService.get(id));
    }

    // multipart/form-data with the fields file, docType, name and (optional) notes
    @PostMapping(value = "/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DocumentResponse> upload(@Valid @ModelAttribute DocumentUploadRequest request) {
        log.info("Uploading a {}", request.getDocType());
        return ResponseEntity.status(HttpStatus.CREATED).body(documentService.upload(request));
    }

    @PutMapping("/documents/{id}")
    public ResponseEntity<DocumentResponse> update(
            @PathVariable Long id, @Valid @RequestBody UpdateDocumentRequest request) {
        log.info("Updating document {}", id);
        return ResponseEntity.ok(documentService.update(id, request));
    }

    @DeleteMapping("/documents/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        log.info("Deleting document {}", id);
        documentService.delete(id);
        return ResponseEntity.noContent().build();
    }

    // Sent as an attachment with a content type fixed by the server, so a browser downloads it and never opens it in
    // the page.
    @GetMapping("/documents/{id}/download")
    public ResponseEntity<InputStreamResource> download(@PathVariable Long id) {
        DocumentDownload download = documentService.download(id);
        ResponseEntity.BodyBuilder response = ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(download.fileName(), StandardCharsets.UTF_8)
                                .build()
                                .toString())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType(download.contentType()));
        if (download.fileSize() != null) {
            response = response.contentLength(download.fileSize());
        }
        return response.body(new InputStreamResource(download.content()));
    }

    // replaces the attached documents with exactly the ones listed (at most one resume and one cover letter)
    @PutMapping("/applications/{applicationId}/documents")
    public ResponseEntity<List<DocumentResponse>> setApplicationDocuments(
            @PathVariable Long applicationId, @Valid @RequestBody ApplicationDocumentsRequest request) {
        log.info("Setting documents for application {}", applicationId);
        return ResponseEntity.ok(documentService.setApplicationDocuments(applicationId, request));
    }
}
