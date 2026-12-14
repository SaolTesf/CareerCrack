package com.careercrack.careercrack.services;

/** One reminder, ready to send. */
public record ReminderMessage(String toEmail, String subject, String body) {
}
