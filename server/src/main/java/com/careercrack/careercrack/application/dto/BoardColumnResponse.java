package com.careercrack.careercrack.application.dto;

import com.careercrack.careercrack.application.ApplicationStatus;
import java.util.List;
import lombok.Getter;

/** One Kanban column. The board endpoint returns every stage in pipeline order, empty ones included. */
@Getter
public class BoardColumnResponse {
    private final ApplicationStatus status;
    private final int count;
    private final List<ApplicationSummaryResponse> applications;

    public BoardColumnResponse(ApplicationStatus status, List<ApplicationSummaryResponse> applications) {
        this.status = status;
        this.applications = applications;
        this.count = applications.size();
    }
}
