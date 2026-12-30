package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.dtos.BackupResponse;
import com.careercrack.careercrack.enums.ImportFormat;
import com.careercrack.careercrack.services.ApplicationExportService;
import com.careercrack.careercrack.services.BackupService;
import com.careercrack.careercrack.services.CurrentUserService;
import com.careercrack.careercrack.services.RateLimiter;
import com.careercrack.careercrack.utils.SpreadsheetFiles;
import java.time.Duration;
import java.time.LocalDate;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequestMapping("/api/export")
public class ExportController {

    private final ApplicationExportService exportService;
    private final BackupService backupService;
    private final RateLimiter rateLimiter;
    private final CurrentUserService currentUserService;

    public ExportController(
            ApplicationExportService exportService,
            BackupService backupService,
            RateLimiter rateLimiter,
            CurrentUserService currentUserService) {
        this.exportService = exportService;
        this.backupService = backupService;
        this.rateLimiter = rateLimiter;
        this.currentUserService = currentUserService;
    }

    // GET /api/export/applications?format=csv or xlsx: the same columns the import reads
    @GetMapping("/applications")
    public ResponseEntity<byte[]> applications(@RequestParam(defaultValue = "csv") String format) {
        ImportFormat fileFormat = SpreadsheetFiles.parseFormat(format);
        countDownload();
        log.info("Exporting applications as {}", fileFormat);
        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        attachment("careercrack-applications-" + LocalDate.now() + "."
                                + SpreadsheetFiles.extension(fileFormat)))
                .contentType(MediaType.parseMediaType(SpreadsheetFiles.contentType(fileFormat)))
                .body(exportService.export(fileFormat));
    }

    // GET /api/export/backup: everything as one JSON file
    @GetMapping("/backup")
    public ResponseEntity<BackupResponse> backup() {
        countDownload();
        log.info("Creating a backup");
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, attachment("careercrack-backup-" + LocalDate.now() + ".json"))
                .contentType(MediaType.APPLICATION_JSON)
                .body(backupService.backup());
    }

    // exports and backups read everything a user has, so they share one limit
    private void countDownload() {
        rateLimiter.attempt("export:" + currentUserService.getCurrentUserId(), 30, Duration.ofHours(1));
    }

    private static String attachment(String fileName) {
        return ContentDisposition.attachment().filename(fileName).build().toString();
    }
}
