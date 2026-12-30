package com.careercrack.careercrack.application.dto;

import com.careercrack.careercrack.application.ApplicationStatus;
import com.careercrack.careercrack.application.SalaryPeriod;
import com.careercrack.careercrack.application.WorkMode;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** What the list view and the Kanban cards need. The long fields and related records are in ApplicationResponse. */
@Getter
@Setter
@NoArgsConstructor
public class ApplicationSummaryResponse {
    private Long id;
    private Long companyId;
    private String companyName;
    private String roleTitle;
    private ApplicationStatus status;
    private BigDecimal salaryMin;
    private BigDecimal salaryMax;
    private String salaryCurrency;
    private SalaryPeriod salaryPeriod;
    private String location;
    private WorkMode workMode;
    private String jobUrl;
    private LocalDate postingDate;
    private LocalDate appliedDate;
    private String source;
    private Integer sortOrder;
    private Instant createdAt;
    private Instant updatedAt;
}
