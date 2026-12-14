package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.services.ReminderService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class ReminderTriggerControllerTest {

    @Test
    void rejectsMissingOrIncorrectSchedulerToken() {
        ReminderService reminderService = mock(ReminderService.class);
        ReminderTriggerController controller = new ReminderTriggerController(reminderService, "configured-secret");

        assertEquals(HttpStatus.UNAUTHORIZED, controller.run(null).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED, controller.run("wrong-secret").getStatusCode());
        verifyNoInteractions(reminderService);
    }

    @Test
    void returnsReminderCountForValidSchedulerToken() {
        ReminderService reminderService = mock(ReminderService.class);
        when(reminderService.sendDueReminders()).thenReturn(3);
        ReminderTriggerController controller = new ReminderTriggerController(reminderService, "configured-secret");

        ResponseEntity<Integer> response = controller.run("configured-secret");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(3, response.getBody());
        verify(reminderService).sendDueReminders();
    }

    @Test
    void rejectsEveryTokenWhenNoSecretIsConfigured() {
        ReminderService reminderService = mock(ReminderService.class);
        ReminderTriggerController controller = new ReminderTriggerController(reminderService, " ");

        assertEquals(HttpStatus.UNAUTHORIZED, controller.run("any-token").getStatusCode());
        verifyNoInteractions(reminderService);
    }
}
