package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.services.ReminderService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
@RequestMapping("/internal/reminders")
public class ReminderTriggerController {

    private static final String SCHEDULER_TOKEN_HEADER = "X-Scheduler-Token";

    private final ReminderService reminderService;
    private final String schedulerToken;

    public ReminderTriggerController(
            ReminderService reminderService,
            @Value("${app.reminders.scheduler-token:}") String schedulerToken) {
        this.reminderService = reminderService;
        this.schedulerToken = schedulerToken;
    }

    @PostMapping("/run")
    public ResponseEntity<Integer> run(
            @RequestHeader(name = SCHEDULER_TOKEN_HEADER, required = false) String suppliedToken) {
        if (!isAuthorized(suppliedToken)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(reminderService.sendDueReminders());
    }

    private boolean isAuthorized(String suppliedToken) {
        if (schedulerToken == null || schedulerToken.isBlank() || suppliedToken == null) {
            return false;
        }
        return MessageDigest.isEqual(
                schedulerToken.getBytes(StandardCharsets.UTF_8),
                suppliedToken.getBytes(StandardCharsets.UTF_8));
    }
}
