package com.careercrack.careercrack.transfer.dto;

import com.careercrack.careercrack.transfer.ImportFormat;
import com.careercrack.careercrack.transfer.ImportStatus;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class ImportJobResponse {
    private Long id;
    private String fileName;
    private ImportFormat fileFormat;
    private ImportStatus status;
    private Integer totalRows;
    private Integer importedRows;
    private Integer failedRows;
    // one problem per line, e.g. "Row 14: role title is required"
    private String errorReport;
    private Instant createdAt;
    private Instant completedAt;
}
