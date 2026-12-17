package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.dtos.DashboardResponse;
import com.careercrack.careercrack.services.DashboardService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    // the funnel, counts per stage, applications per week, upcoming and overdue events, recent applications
    @GetMapping
    public ResponseEntity<DashboardResponse> get() {
        log.info("Loading the dashboard");
        return ResponseEntity.ok(dashboardService.get());
    }
}
