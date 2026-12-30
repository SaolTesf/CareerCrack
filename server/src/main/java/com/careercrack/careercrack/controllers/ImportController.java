package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.common.PageResponse;
import com.careercrack.careercrack.common.RateLimiter;
import com.careercrack.careercrack.dtos.ImportJobResponse;
import com.careercrack.careercrack.dtos.ImportUndoResponse;
import com.careercrack.careercrack.enums.ImportFormat;
import com.careercrack.careercrack.services.ApplicationExportService;
import com.careercrack.careercrack.services.ApplicationImportService;
import com.careercrack.careercrack.services.CurrentUserService;
import com.careercrack.careercrack.utils.SpreadsheetFiles;
import java.time.Duration;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@Slf4j
@RestController
@RequestMapping("/api/imports")
public class ImportController {

    private final ApplicationImportService importService;
    private final ApplicationExportService exportService;
    private final RateLimiter rateLimiter;
    private final CurrentUserService currentUserService;

    public ImportController(
            ApplicationImportService importService,
            ApplicationExportService exportService,
            RateLimiter rateLimiter,
            CurrentUserService currentUserService) {
        this.importService = importService;
        this.exportService = exportService;
        this.rateLimiter = rateLimiter;
        this.currentUserService = currentUserService;
    }

    // GET /api/imports/template?format=csv or xlsx: the right headers and one example row
    @GetMapping("/template")
    public ResponseEntity<byte[]> template(@RequestParam(defaultValue = "csv") String format) {
        ImportFormat fileFormat = SpreadsheetFiles.parseFormat(format);
        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("careercrack-import-template." + SpreadsheetFiles.extension(fileFormat))
                                .build()
                                .toString())
                .contentType(MediaType.parseMediaType(SpreadsheetFiles.contentType(fileFormat)))
                .body(exportService.template(fileFormat));
    }

    // multipart/form-data with the fields file and (optional, default true) skipDuplicates
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImportJobResponse> upload(
            @RequestParam("file") MultipartFile file, @RequestParam(defaultValue = "true") boolean skipDuplicates) {
        rateLimiter.attempt("import:" + currentUserService.getCurrentUserId(), 20, Duration.ofHours(1));
        log.info("Importing a file, skipDuplicates={}", skipDuplicates);
        return ResponseEntity.status(HttpStatus.CREATED).body(importService.importFile(file, skipDuplicates));
    }

    @GetMapping
    public ResponseEntity<PageResponse<ImportJobResponse>> list(
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(importService.list(page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ImportJobResponse> get(@PathVariable Long id) {
        return ResponseEntity.ok(importService.get(id));
    }

    // Undo: deletes the applications this import created and the import record
    @DeleteMapping("/{id}")
    public ResponseEntity<ImportUndoResponse> undo(@PathVariable Long id) {
        log.info("Undoing import {}", id);
        return ResponseEntity.ok(importService.undo(id));
    }
}
