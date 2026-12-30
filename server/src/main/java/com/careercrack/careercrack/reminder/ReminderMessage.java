package com.careercrack.careercrack.reminder;

/** One reminder, ready to send. */
public record ReminderMessage(String toEmail, String subject, String body) {}
