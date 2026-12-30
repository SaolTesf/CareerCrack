package com.careercrack.careercrack.services;

import com.careercrack.careercrack.config.ReminderProperties;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Runs the reminder job on a timer. The timing comes from ReminderProperties (app.reminders.*).
 * "Fixed delay" means the next check starts a set time after the previous one finished, so checks never overlap.
 */
@Slf4j
@Component
public class ReminderScheduler {

    private final ReminderService reminderService;
    private final ReminderProperties properties;

    public ReminderScheduler(ReminderService reminderService, ReminderProperties properties) {
        this.reminderService = reminderService;
        this.properties = properties;
    }

    @PostConstruct
    void announce() {
        log.info(
                "Reminder job: enabled={}, checks every {}, skips reminders more than {} late",
                properties.isEnabled(),
                properties.getCheckInterval(),
                properties.getMaxLateness());
    }

    @Scheduled(
            initialDelayString = "#{@reminderProperties.initialDelay.toMillis()}",
            fixedDelayString = "#{@reminderProperties.checkInterval.toMillis()}")
    public void run() {
        if (!properties.isEnabled()) {
            return;
        }
        try {
            int sent = reminderService.sendDueReminders();
            if (sent > 0) {
                log.info("Sent {} reminder(s)", sent);
            }
        } catch (RuntimeException e) {
            // a failed run must not stop the timer: the next run tries again
            log.error("The reminder job failed", e);
        }
    }
}
