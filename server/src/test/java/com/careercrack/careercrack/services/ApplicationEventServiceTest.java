package com.careercrack.careercrack.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.company.Company;
import com.careercrack.careercrack.dtos.EventRequest;
import com.careercrack.careercrack.dtos.EventResponse;
import com.careercrack.careercrack.enums.EventType;
import com.careercrack.careercrack.mappers.EventMapper;
import com.careercrack.careercrack.models.ApplicationEvent;
import com.careercrack.careercrack.models.JobApplication;
import com.careercrack.careercrack.repositories.ApplicationEventRepository;
import com.careercrack.careercrack.repositories.JobApplicationRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mapstruct.factory.Mappers;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ApplicationEventServiceTest {

    private static final Instant INTERVIEW_AT = Instant.parse("2026-11-03T19:00:00Z");
    private static final Instant REMIND_AT = Instant.parse("2026-11-02T19:00:00Z");
    private static final Instant SENT_AT = Instant.parse("2026-11-02T19:00:05Z");

    @Mock
    private ApplicationEventRepository eventRepository;

    @Mock
    private JobApplicationRepository applicationRepository;

    @Mock
    private CurrentUserService currentUserService;

    private ApplicationEventService service;
    private JobApplication application;

    @BeforeEach
    void setUp() {
        Company acme = new Company();
        acme.setId(3L);
        acme.setName("Acme");
        application = new JobApplication();
        application.setId(5L);
        application.setRoleTitle("Backend Engineer");
        application.setCompany(acme);

        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        when(applicationRepository.findByIdAndUser_Id(5L, 7L)).thenReturn(Optional.of(application));
        when(applicationRepository.existsByIdAndUser_Id(5L, 7L)).thenReturn(true);
        when(eventRepository.save(any(ApplicationEvent.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(eventRepository.saveAndFlush(any(ApplicationEvent.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service = new ApplicationEventService(
                eventRepository, applicationRepository, Mappers.getMapper(EventMapper.class), currentUserService);
    }

    // ---- helpers ----

    private static EventRequest request() {
        EventRequest request = new EventRequest();
        request.setEventType(EventType.INTERVIEW);
        request.setTitle("  Technical interview ");
        request.setEventAt(INTERVIEW_AT);
        return request;
    }

    // an existing event that is ticked off, with a reminder that was already sent
    private ApplicationEvent existingEvent() {
        ApplicationEvent event = new ApplicationEvent();
        event.setId(11L);
        event.setApplication(application);
        event.setEventType(EventType.INTERVIEW);
        event.setTitle("Technical interview");
        event.setEventAt(INTERVIEW_AT);
        event.setRemindAt(REMIND_AT);
        event.setReminderSentAt(SENT_AT);
        event.setCompleted(true);
        when(eventRepository.findByIdAndApplication_IdAndApplication_User_Id(11L, 5L, 7L))
                .thenReturn(Optional.of(event));
        when(eventRepository.findByIdAndApplication_User_Id(11L, 7L)).thenReturn(Optional.of(event));
        return event;
    }

    // ---- create ----

    @Test
    void createLinksTheEventToTheUsersApplicationAndStartsUncompleted() {
        EventResponse response = service.create(5L, request());

        ArgumentCaptor<ApplicationEvent> saved = ArgumentCaptor.forClass(ApplicationEvent.class);
        verify(eventRepository).save(saved.capture());
        assertThat(saved.getValue().getApplication()).isSameAs(application);
        assertThat(saved.getValue().isCompleted()).isFalse();
        assertThat(saved.getValue().getTitle()).isEqualTo("Technical interview");
        assertThat(response.getApplicationId()).isEqualTo(5L);
        assertThat(response.getCompanyName()).isEqualTo("Acme");
        assertThat(response.getRoleTitle()).isEqualTo("Backend Engineer");
    }

    @Test
    void createRefusesSomeoneElsesApplication() {
        when(applicationRepository.findByIdAndUser_Id(6L, 7L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.create(6L, request())).isInstanceOf(ResourceNotFoundException.class);
        verify(eventRepository, never()).save(any(ApplicationEvent.class));
    }

    // ---- update ----

    @Test
    void updateKeepsCompletedWhenTheRequestLeavesItOut() {
        ApplicationEvent event = existingEvent();
        EventRequest request = request();
        request.setTitle("Onsite interview");
        request.setRemindAt(REMIND_AT);

        EventResponse response = service.update(5L, 11L, request);

        assertThat(event.getTitle()).isEqualTo("Onsite interview");
        assertThat(event.isCompleted()).isTrue();
        assertThat(response.isCompleted()).isTrue();
    }

    @Test
    void updateThatMovesTheEventClearsTheReminderSentMark() {
        ApplicationEvent event = existingEvent();
        EventRequest request = request();
        request.setEventAt(INTERVIEW_AT.plus(Duration.ofDays(2)));
        request.setRemindAt(REMIND_AT);

        service.update(5L, 11L, request);

        assertThat(event.getReminderSentAt()).isNull();
    }

    @Test
    void updateThatMovesOnlyTheReminderClearsTheReminderSentMark() {
        ApplicationEvent event = existingEvent();
        EventRequest request = request();
        request.setRemindAt(REMIND_AT.minus(Duration.ofHours(1)));

        service.update(5L, 11L, request);

        assertThat(event.getReminderSentAt()).isNull();
    }

    @Test
    void updateThatChangesNeitherTimeKeepsTheReminderSentMark() {
        ApplicationEvent event = existingEvent();
        EventRequest request = request();
        request.setRemindAt(REMIND_AT);

        service.update(5L, 11L, request);

        assertThat(event.getReminderSentAt()).isEqualTo(SENT_AT);
    }

    @Test
    void updateRefusesAnEventThatIsNotOnThatApplication() {
        existingEvent();
        when(eventRepository.findByIdAndApplication_IdAndApplication_User_Id(11L, 6L, 7L))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.update(6L, 11L, request())).isInstanceOf(ResourceNotFoundException.class);
        verify(eventRepository, never()).saveAndFlush(any(ApplicationEvent.class));
    }

    // ---- complete, delete ----

    @Test
    void setCompletedTicksAnEventOffAndBackOn() {
        ApplicationEvent event = existingEvent();
        event.setCompleted(false);

        EventResponse done = service.setCompleted(11L, true);
        assertThat(event.isCompleted()).isTrue();
        assertThat(done.isCompleted()).isTrue();

        EventResponse undone = service.setCompleted(11L, false);
        assertThat(event.isCompleted()).isFalse();
        assertThat(undone.isCompleted()).isFalse();
    }

    @Test
    void setCompletedRefusesSomeoneElsesEvent() {
        when(eventRepository.findByIdAndApplication_User_Id(99L, 7L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.setCompleted(99L, true)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void deleteRemovesTheEvent() {
        ApplicationEvent event = existingEvent();

        service.delete(5L, 11L);

        verify(eventRepository).delete(event);
    }

    @Test
    void deleteRefusesAnEventThatIsNotOnThatApplication() {
        when(eventRepository.findByIdAndApplication_IdAndApplication_User_Id(11L, 6L, 7L))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(6L, 11L)).isInstanceOf(ResourceNotFoundException.class);
        verify(eventRepository, never()).delete(any(ApplicationEvent.class));
    }

    // ---- lists ----

    @Test
    void listForApplicationReturnsTheApplicationsEvents() {
        ApplicationEvent event = existingEvent();
        when(eventRepository.findAllForApplication(5L, 7L)).thenReturn(List.of(event));

        assertThat(service.listForApplication(5L))
                .extracting(EventResponse::getTitle)
                .containsExactly("Technical interview");
    }

    @Test
    void listForApplicationRefusesSomeoneElsesApplication() {
        when(applicationRepository.existsByIdAndUser_Id(6L, 7L)).thenReturn(false);

        assertThatThrownBy(() -> service.listForApplication(6L)).isInstanceOf(ResourceNotFoundException.class);
        verify(eventRepository, never()).findAllForApplication(anyLong(), anyLong());
    }

    // ---- calendar ----

    @Test
    void calendarWithNoDatesShowsTheNext30DaysIncludingFinishedEvents() {
        ApplicationEvent event = existingEvent();
        when(eventRepository.findInRange(anyLong(), any(Instant.class), any(Instant.class)))
                .thenReturn(List.of(event));

        List<EventResponse> events = service.calendar(null, null, true);

        ArgumentCaptor<Instant> start = ArgumentCaptor.forClass(Instant.class);
        ArgumentCaptor<Instant> end = ArgumentCaptor.forClass(Instant.class);
        verify(eventRepository).findInRange(eq(7L), start.capture(), end.capture());
        assertThat(Duration.between(start.getValue(), end.getValue())).isEqualTo(Duration.ofDays(30));
        assertThat(events).hasSize(1);
    }

    @Test
    void calendarWithoutCompletedEventsAsksForTheUnfinishedOnesOnly() {
        service.calendar(INTERVIEW_AT, INTERVIEW_AT.plus(Duration.ofDays(7)), false);

        verify(eventRepository).findUpcoming(eq(7L), any(Instant.class), any(Instant.class));
        verify(eventRepository, never()).findInRange(anyLong(), any(Instant.class), any(Instant.class));
    }

    @Test
    void calendarRefusesAWindowThatIsBackwardsOrLongerThan366Days() {
        assertThatThrownBy(() -> service.calendar(INTERVIEW_AT, INTERVIEW_AT.minusSeconds(1), true))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.calendar(INTERVIEW_AT, INTERVIEW_AT.plus(Duration.ofDays(367)), true))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void calendarAllowsAWindowOfExactly366Days() {
        assertThat(service.calendar(INTERVIEW_AT, INTERVIEW_AT.plus(Duration.ofDays(366)), true))
                .isEmpty();
    }
}
