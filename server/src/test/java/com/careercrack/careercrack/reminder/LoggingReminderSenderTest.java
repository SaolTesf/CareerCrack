package com.careercrack.careercrack.reminder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

@ExtendWith(OutputCaptureExtension.class)
class LoggingReminderSenderTest {

    private final LoggingReminderSender sender = new LoggingReminderSender();

    @Test
    void isAlwaysAvailableSoThereIsAlwaysAFallback() {
        assertThat(sender.isAvailable()).isTrue();
    }

    @Test
    void theLogDoesNotSayWhoOrWhatTheReminderIsAbout(CapturedOutput output) {
        sender.send(new ReminderMessage("saol@example.com", "Reminder: Interview at Acme", "Body"));

        assertThat(output.getAll()).contains("Reminder ready").doesNotContain("Acme", "saol@");
    }

    @Test
    void sendingOnlyLogsAndNeverThrows() {
        assertThatCode(() ->
                        sender.send(new ReminderMessage("saol@example.com", "Reminder: Interview at Acme", "Body")))
                .doesNotThrowAnyException();
    }

    @Test
    void maskEmailKeepsOnlyTheFirstLetterAndTheDomain() {
        assertThat(LoggingReminderSender.maskEmail("saol@example.com")).isEqualTo("s***@example.com");
    }

    @Test
    void maskEmailCopesWithMissingOrMalformedAddresses() {
        assertThat(LoggingReminderSender.maskEmail(null)).isEmpty();
        assertThat(LoggingReminderSender.maskEmail("not-an-email")).isEqualTo("***");
        assertThat(LoggingReminderSender.maskEmail("@example.com")).isEqualTo("***");
    }
}
