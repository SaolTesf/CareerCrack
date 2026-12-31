package com.careercrack.careercrack.reminder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.careercrack.careercrack.application.ApplicationEvent;
import com.careercrack.careercrack.application.ApplicationEventRepository;
import com.careercrack.careercrack.application.EventType;
import com.careercrack.careercrack.application.JobApplication;
import com.careercrack.careercrack.company.Company;
import com.careercrack.careercrack.user.User;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.PlatformTransactionManager;

@ExtendWith({MockitoExtension.class, OutputCaptureExtension.class})
@MockitoSettings(strictness = Strictness.LENIENT)
class ReminderServiceTest {

    private static final Instant NOW = Instant.parse("2026-11-19T19:00:30Z");
    private static final Instant REMIND_AT = Instant.parse("2026-11-19T19:00:00Z");
    private static final Instant EVENT_AT = Instant.parse("2026-11-20T19:00:00Z");

    @Mock
    private ApplicationEventRepository eventRepository;

    @Mock
    private ReminderSender sender;

    @Mock
    private ReminderSender unavailableSender;

    @Mock
    private PlatformTransactionManager transactionManager;

    private ReminderProperties properties;
    private ReminderService service;

    @BeforeEach
    void setUp() {
        properties = new ReminderProperties();
        when(sender.isAvailable()).thenReturn(true);
        when(unavailableSender.isAvailable()).thenReturn(false);
        when(eventRepository.claimReminder(anyLong(), any(Instant.class), any(Instant.class)))
                .thenReturn(1);
        service = serviceWith(List.of(sender));
    }

    // ---- helpers ----

    private ReminderService serviceWith(List<ReminderSender> senders) {
        return new ReminderService(
                eventRepository, properties, senders, transactionManager, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private static ApplicationEvent event(Long id, String title) {
        User user = new User();
        user.setId(7L);
        user.setFirstName("Saol");
        user.setEmail("saol@example.com");
        Company company = new Company();
        company.setName("Acme");
        JobApplication application = new JobApplication();
        application.setId(5L);
        application.setRoleTitle("Backend Engineer");
        application.setCompany(company);
        application.setUser(user);

        ApplicationEvent event = new ApplicationEvent();
        event.setId(id);
        event.setApplication(application);
        event.setEventType(EventType.INTERVIEW);
        event.setTitle(title);
        event.setEventAt(EVENT_AT);
        event.setRemindAt(REMIND_AT);
        return event;
    }

    private void due(ApplicationEvent... events) {
        when(eventRepository.findDueReminders(any(Instant.class), any(Instant.class), any(Pageable.class)))
                .thenReturn(List.of(events));
    }

    private ReminderMessage sentMessage() {
        ArgumentCaptor<ReminderMessage> message = ArgumentCaptor.forClass(ReminderMessage.class);
        verify(sender).send(message.capture());
        return message.getValue();
    }

    // ---- the happy path ----

    @Test
    void sendsADueReminderAfterClaimingIt() {
        due(event(11L, "Technical interview"));

        int sent = service.sendDueReminders();

        assertThat(sent).isEqualTo(1);
        verify(eventRepository).claimReminder(11L, REMIND_AT, NOW);
        ReminderMessage message = sentMessage();
        assertThat(message.toEmail()).isEqualTo("saol@example.com");
        assertThat(message.subject()).isEqualTo("Reminder: Technical interview at Acme");
        assertThat(message.body())
                .contains(
                        "Hi Saol,",
                        "Technical interview",
                        "Type: Interview",
                        "When: Friday, Nov 20, 2026 at 19:00 UTC",
                        "Role: Backend Engineer at Acme");
    }

    @Test
    void asksOnlyForRemindersThatAreNotMoreThan24HoursLate() {
        service.sendDueReminders();

        verify(eventRepository).findDueReminders(eq(NOW), eq(NOW.minus(Duration.ofHours(24))), any(Pageable.class));
    }

    @Test
    void doesNothingWhenNothingIsDue() {
        assertThat(service.sendDueReminders()).isEqualTo(0);
        verify(sender, never()).send(any(ReminderMessage.class));
    }

    @Test
    void theMessageShowsWhereAndNotesOnlyWhenThereAreSome() {
        ApplicationEvent withExtras = event(11L, "Technical interview");
        withExtras.setLocation("https://meet.example.com/abc");
        withExtras.setNotes("Bring a laptop");
        due(withExtras);
        service.sendDueReminders();
        assertThat(sentMessage().body()).contains("Where: https://meet.example.com/abc", "Notes: Bring a laptop");
    }

    @Test
    void theMessageLeavesOutWhereAndNotesWhenThereAreNone() {
        due(event(11L, "Technical interview"));
        service.sendDueReminders();
        assertThat(sentMessage().body()).doesNotContain("Where:", "Notes:");
    }

    @Test
    void aTitleCannotAddEmailHeaders() {
        due(event(11L, "Interview\r\nBcc: evil@example.com"));

        service.sendDueReminders();

        assertThat(sentMessage().subject()).doesNotContain("\r", "\n");
    }

    // ---- once only, and retries ----

    @Test
    void skipsAReminderThatAnotherCopyOfTheAppAlreadyClaimed() {
        due(event(11L, "Technical interview"));
        when(eventRepository.claimReminder(11L, REMIND_AT, NOW)).thenReturn(0);

        int sent = service.sendDueReminders();

        assertThat(sent).isEqualTo(0);
        verify(sender, never()).send(any(ReminderMessage.class));
        verify(eventRepository, never()).releaseReminder(anyLong(), any(Instant.class));
    }

    @Test
    void givesTheClaimBackWhenSendingFailsSoTheNextRunTriesAgain() {
        due(event(11L, "Technical interview"));
        doThrow(new RuntimeException("smtp down")).when(sender).send(any(ReminderMessage.class));

        int sent = service.sendDueReminders();

        assertThat(sent).isEqualTo(0);
        verify(eventRepository).releaseReminder(11L, NOW);
    }

    @Test
    void keepsTheClaimWhenTheSendWorks() {
        due(event(11L, "Technical interview"));

        service.sendDueReminders();

        verify(eventRepository, never()).releaseReminder(anyLong(), any(Instant.class));
    }

    @Test
    void aRefusedAddressIsNotLogged(CapturedOutput output) {
        due(event(11L, "Technical interview"));
        doThrow(new RuntimeException("550 <saol@example.com>: Recipient address rejected"))
                .when(sender)
                .send(any(ReminderMessage.class));

        service.sendDueReminders();

        assertThat(output.getAll())
                .contains("event 11", "Recipient address rejected")
                .doesNotContain("saol@example.com");
    }

    @Test
    void aFailedSendDoesNotStopTheRestOfTheBatch() {
        due(event(11L, "First"), event(12L, "Second"));
        doThrow(new RuntimeException("smtp down")).doNothing().when(sender).send(any(ReminderMessage.class));

        int sent = service.sendDueReminders();

        assertThat(sent).isEqualTo(1);
        verify(eventRepository).releaseReminder(11L, NOW);
        verify(eventRepository, never()).releaseReminder(eq(12L), any(Instant.class));
    }

    @Test
    void anEventThatCannotBeTurnedIntoAMessageIsSkippedAndTheRestStillGoOut() {
        ApplicationEvent broken = new ApplicationEvent();
        broken.setId(12L);
        due(broken, event(11L, "Technical interview"));

        int sent = service.sendDueReminders();

        assertThat(sent).isEqualTo(1);
        verify(eventRepository, never()).claimReminder(eq(12L), any(Instant.class), any(Instant.class));
    }

    // ---- senders and batches ----

    @Test
    void usesTheFirstSenderThatIsAvailable() {
        service = serviceWith(List.of(unavailableSender, sender));
        due(event(11L, "Technical interview"));

        service.sendDueReminders();

        verify(unavailableSender, never()).send(any(ReminderMessage.class));
        verify(sender).send(any(ReminderMessage.class));
    }

    @Test
    void failsWithoutClaimingAnythingWhenNoSenderIsAvailable() {
        service = serviceWith(List.of(unavailableSender));
        due(event(11L, "Technical interview"));

        assertThatThrownBy(() -> service.sendDueReminders()).isInstanceOf(IllegalStateException.class);
        verify(eventRepository, never()).claimReminder(anyLong(), any(Instant.class), any(Instant.class));
    }

    @Test
    void asksForOnePageOfTheConfiguredBatchSize() {
        properties.setBatchSize(25);

        service.sendDueReminders();

        ArgumentCaptor<Pageable> page = ArgumentCaptor.forClass(Pageable.class);
        verify(eventRepository).findDueReminders(any(Instant.class), any(Instant.class), page.capture());
        assertThat(page.getValue().getPageNumber()).isEqualTo(0);
        assertThat(page.getValue().getPageSize()).isEqualTo(25);
    }

    @Test
    void aBatchSizeBelowOneStillAsksForOne() {
        properties.setBatchSize(0);

        service.sendDueReminders();

        ArgumentCaptor<Pageable> page = ArgumentCaptor.forClass(Pageable.class);
        verify(eventRepository).findDueReminders(any(Instant.class), any(Instant.class), page.capture());
        assertThat(page.getValue().getPageSize()).isEqualTo(1);
    }
}
