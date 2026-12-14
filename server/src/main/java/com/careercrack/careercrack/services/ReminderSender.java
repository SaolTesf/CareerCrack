package com.careercrack.careercrack.services;

/**
 * Delivers a reminder. The reminder job uses the first sender (by @Order) that says it is available,
 * so a real mail sender wins over the logging one whenever a mail server is configured.
 */
public interface ReminderSender {

    /** False when this sender is not set up, for example when no mail server is configured. */
    boolean isAvailable();

    /** Sends one reminder. Throw a RuntimeException if it could not be delivered, so the job tries again later. */
    void send(ReminderMessage message);
}
