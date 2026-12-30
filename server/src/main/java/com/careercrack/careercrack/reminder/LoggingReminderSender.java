package com.careercrack.careercrack.reminder;

import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * The fallback when no mail server is set up: it only writes the reminder to the log, so the whole flow can be tried
 * locally. The email address is masked in the log, and the full text is only logged at DEBUG level.
 */
@Slf4j
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
public class LoggingReminderSender implements ReminderSender {

    @Override
    public boolean isAvailable() {
        return true;
    }

    @Override
    public void send(ReminderMessage message) {
        log.info(
                "Reminder ready for {} (no mail server is set up, so it was only logged): {}",
                maskEmail(message.toEmail()),
                message.subject());
        log.debug("Reminder text:\n{}", message.body());
    }

    // saol@example.com becomes s***@example.com
    static String maskEmail(String email) {
        if (email == null) {
            return "";
        }
        int at = email.indexOf('@');
        if (at <= 0) {
            return "***";
        }
        return email.charAt(0) + "***" + email.substring(at);
    }
}
