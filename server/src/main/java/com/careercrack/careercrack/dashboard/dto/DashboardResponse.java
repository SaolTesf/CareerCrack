package com.careercrack.careercrack.dashboard.dto;

import com.careercrack.careercrack.application.dto.ApplicationSummaryResponse;
import com.careercrack.careercrack.application.dto.EventResponse;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;

/** Everything the dashboard page needs in one request. */
@Getter
@AllArgsConstructor
public class DashboardResponse {
    private final FunnelResponse funnel;
    // every stage in pipeline order, zeros included
    private final List<StatusCountResponse> byStatus;
    private final List<WeeklyCountResponse> appliedPerWeek;
    private final List<EventResponse> upcomingEvents;
    private final List<EventResponse> overdueEvents;
    private final List<ApplicationSummaryResponse> recentApplications;
}
