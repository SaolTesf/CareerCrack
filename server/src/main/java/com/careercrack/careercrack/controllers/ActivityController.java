package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.dtos.ActivityRequest;
import com.careercrack.careercrack.dtos.ActivityResponse;
import com.careercrack.careercrack.dtos.PageResponse;
import com.careercrack.careercrack.services.ActivityService;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequestMapping("/api/applications/{applicationId}/activities")
public class ActivityController {

    private final ActivityService activityService;

    public ActivityController(ActivityService activityService) {
        this.activityService = activityService;
    }

    // sortBy: occurredAt (default, newest first), createdAt, title, activityType or selfRating
    @GetMapping
    public ResponseEntity<PageResponse<ActivityResponse>> list(@PathVariable Long applicationId,
                                                               @RequestParam(defaultValue = "0") int page,
                                                               @RequestParam(defaultValue = "20") int size,
                                                               @RequestParam(defaultValue = "occurredAt") String sortBy,
                                                               @RequestParam(defaultValue = "false") boolean ascending) {
        return ResponseEntity.ok(activityService.list(applicationId, page, size, sortBy, ascending));
    }

    @GetMapping("/{activityId}")
    public ResponseEntity<ActivityResponse> get(@PathVariable Long applicationId, @PathVariable Long activityId) {
        return ResponseEntity.ok(activityService.get(applicationId, activityId));
    }

    @PostMapping
    public ResponseEntity<ActivityResponse> create(@PathVariable Long applicationId, @Valid @RequestBody ActivityRequest request) {
        log.info("Creating activity for application {}", applicationId);
        return ResponseEntity.status(HttpStatus.CREATED).body(activityService.create(applicationId, request));
    }

    @PutMapping("/{activityId}")
    public ResponseEntity<ActivityResponse> update(@PathVariable Long applicationId, @PathVariable Long activityId,
                                                   @Valid @RequestBody ActivityRequest request) {
        log.info("Updating activity {} of application {}", activityId, applicationId);
        return ResponseEntity.ok(activityService.update(applicationId, activityId, request));
    }

    @DeleteMapping("/{activityId}")
    public ResponseEntity<Void> delete(@PathVariable Long applicationId, @PathVariable Long activityId) {
        log.info("Deleting activity {} of application {}", activityId, applicationId);
        activityService.delete(applicationId, activityId);
        return ResponseEntity.noContent().build();
    }
}
