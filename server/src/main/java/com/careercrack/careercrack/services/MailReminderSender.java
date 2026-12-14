package com.careercrack.careercrack.services;

import com.careercrack.careercrack.config.ReminderProperties;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.annotation.Order;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * OPTIONAL. Sends reminders by email. Add this file only after adding the dependency spring-boot-starter-mail,
 * otherwise your project will not compile.
 *
 * It is used only when a mail server is configured (spring.mail.host); with none, the reminder job falls back to
 * LoggingReminderSender. A failed send throws a MailException, so the job gives the claim back and tries again.
 */
@Component
@Order(1)
public class MailReminderSender implements ReminderSender {

    private final ObjectProvider<JavaMailSender> mailSender;
    private final ReminderProperties properties;

    public MailReminderSender(ObjectProvider<JavaMailSender> mailSender, ReminderProperties properties) {
        this.mailSender = mailSender;
        this.properties = properties;
    }

    @Override
    public boolean isAvailable() {
        return mailSender.getIfAvailable() != null;
    }

    @Override
    public void send(ReminderMessage message) {
        JavaMailSender sender = mailSender.getObject();
        SimpleMailMessage mail = new SimpleMailMessage();
        if (properties.getFrom() != null && !properties.getFrom().isBlank()) {
            mail.setFrom(properties.getFrom());
        }
        mail.setTo(message.toEmail());
        mail.setSubject(message.subject());
        mail.setText(message.body());
        sender.send(mail);
    }
}
