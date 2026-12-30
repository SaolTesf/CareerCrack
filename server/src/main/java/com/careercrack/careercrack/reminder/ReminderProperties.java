package com.careercrack.careercrack.reminder;

import java.time.Duration;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Settings for the reminder job, read from application.properties. Every one is optional.
 * Durations can be written as 30s, 5m, 24h or PT5M.
 */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "app.reminders")
public class ReminderProperties {

    // app.reminders.enabled=false stops this copy of the app from sending reminders
    private boolean enabled = true;

    // how often the job looks for reminders that are due
    private Duration checkInterval = Duration.ofMinutes(1);

    // how long after startup the first check happens
    private Duration initialDelay = Duration.ofSeconds(30);

    // A reminder later than this after its time is skipped: the app was down, and the moment has passed.
    private Duration maxLateness = Duration.ofHours(24);

    // the most reminders handled in one check
    private int batchSize = 50;

    // the From address of the emails, e.g. "CareerCrack <no-reply@example.com>". Empty: the mail server's default.
    private String from;
}
