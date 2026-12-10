package com.careercrack.careercrack.services;

import com.careercrack.careercrack.config.ReminderProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReminderSchedulerTest {

    @Mock
    private ReminderService reminderService;

    private ReminderProperties properties;
    private ReminderScheduler scheduler;

    @BeforeEach
    void setUp() {
        properties = new ReminderProperties();
        scheduler = new ReminderScheduler(reminderService, properties);
    }

    @Test
    void runsTheReminderJobWhenEnabled() {
        scheduler.run();

        verify(reminderService).sendDueReminders();
    }

    @Test
    void doesNothingWhenTurnedOff() {
        properties.setEnabled(false);

        scheduler.run();

        verify(reminderService, never()).sendDueReminders();
    }

    @Test
    void aFailingRunDoesNotStopTheTimer() {
        when(reminderService.sendDueReminders()).thenThrow(new RuntimeException("database is down"));

        assertThatCode(() -> scheduler.run()).doesNotThrowAnyException();
    }
}
