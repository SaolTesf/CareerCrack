package com.careercrack.careercrack.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.PageResponse;
import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.dtos.ActivityRequest;
import com.careercrack.careercrack.dtos.ActivityResponse;
import com.careercrack.careercrack.enums.ActivityType;
import com.careercrack.careercrack.mappers.ActivityMapper;
import com.careercrack.careercrack.models.ApplicationActivity;
import com.careercrack.careercrack.models.ApplicationEvent;
import com.careercrack.careercrack.models.JobApplication;
import com.careercrack.careercrack.repositories.ApplicationActivityRepository;
import com.careercrack.careercrack.repositories.ApplicationEventRepository;
import com.careercrack.careercrack.repositories.JobApplicationRepository;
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
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ActivityServiceTest {

    private static final Instant SCREEN_AT = Instant.parse("2026-10-09T15:30:00Z");

    @Mock
    private ApplicationActivityRepository activityRepository;

    @Mock
    private ApplicationEventRepository eventRepository;

    @Mock
    private JobApplicationRepository applicationRepository;

    @Mock
    private CurrentUserService currentUserService;

    private ActivityService service;
    private JobApplication application;

    @BeforeEach
    void setUp() {
        application = new JobApplication();
        application.setId(5L);

        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        when(applicationRepository.findByIdAndUser_Id(5L, 7L)).thenReturn(Optional.of(application));
        when(applicationRepository.existsByIdAndUser_Id(5L, 7L)).thenReturn(true);
        when(activityRepository.save(any(ApplicationActivity.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(activityRepository.saveAndFlush(any(ApplicationActivity.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service = new ActivityService(
                activityRepository,
                eventRepository,
                applicationRepository,
                Mappers.getMapper(ActivityMapper.class),
                currentUserService);
    }

    // ---- helpers ----

    private static ActivityRequest request() {
        ActivityRequest request = new ActivityRequest();
        request.setTitle("Recruiter screen");
        return request;
    }

    private ApplicationEvent eventOnThisApplication(Long id, String title) {
        ApplicationEvent event = new ApplicationEvent();
        event.setId(id);
        event.setApplication(application);
        event.setTitle(title);
        when(eventRepository.findByIdAndApplication_IdAndApplication_User_Id(id, 5L, 7L))
                .thenReturn(Optional.of(event));
        return event;
    }

    private ApplicationActivity existingActivity() {
        ApplicationActivity activity = new ApplicationActivity();
        activity.setId(40L);
        activity.setApplication(application);
        activity.setActivityType(ActivityType.INTERVIEW);
        activity.setTitle("Recruiter screen");
        activity.setOccurredAt(SCREEN_AT);
        activity.setQuestionsAsked("Why Acme?");
        activity.setNotes("Went well");
        activity.setSelfRating((short) 4);
        when(activityRepository.findByIdAndApplication_IdAndApplication_User_Id(40L, 5L, 7L))
                .thenReturn(Optional.of(activity));
        return activity;
    }

    // ---- create ----

    @Test
    void createDefaultsTheTypeToNoteAndTheTimeToNow() {
        Instant before = Instant.now();

        service.create(5L, request());

        ArgumentCaptor<ApplicationActivity> saved = ArgumentCaptor.forClass(ApplicationActivity.class);
        verify(activityRepository).save(saved.capture());
        assertThat(saved.getValue().getApplication()).isSameAs(application);
        assertThat(saved.getValue().getActivityType()).isEqualTo(ActivityType.NOTE);
        assertThat(saved.getValue().getOccurredAt()).isBetween(before, Instant.now());
        assertThat(saved.getValue().getEvent()).isNull();
    }

    @Test
    void createKeepsTheTypeAndTimeTheRequestGives() {
        ActivityRequest request = request();
        request.setActivityType(ActivityType.CALL);
        request.setOccurredAt(SCREEN_AT);

        service.create(5L, request);

        ArgumentCaptor<ApplicationActivity> saved = ArgumentCaptor.forClass(ApplicationActivity.class);
        verify(activityRepository).save(saved.capture());
        assertThat(saved.getValue().getActivityType()).isEqualTo(ActivityType.CALL);
        assertThat(saved.getValue().getOccurredAt()).isEqualTo(SCREEN_AT);
    }

    @Test
    void createLinksAnEventOfTheSameApplication() {
        ApplicationEvent interview = eventOnThisApplication(30L, "Technical interview");
        ActivityRequest request = request();
        request.setEventId(30L);

        ActivityResponse response = service.create(5L, request);

        ArgumentCaptor<ApplicationActivity> saved = ArgumentCaptor.forClass(ApplicationActivity.class);
        verify(activityRepository).save(saved.capture());
        assertThat(saved.getValue().getEvent()).isSameAs(interview);
        assertThat(response.getEventId()).isEqualTo(30L);
        assertThat(response.getEventTitle()).isEqualTo("Technical interview");
    }

    @Test
    void createRefusesAnEventFromAnotherApplicationOrUser() {
        when(eventRepository.findByIdAndApplication_IdAndApplication_User_Id(30L, 5L, 7L))
                .thenReturn(Optional.empty());
        ActivityRequest request = request();
        request.setEventId(30L);

        assertThatThrownBy(() -> service.create(5L, request)).isInstanceOf(BadRequestException.class);
        verify(activityRepository, never()).save(any(ApplicationActivity.class));
    }

    @Test
    void createRefusesSomeoneElsesApplication() {
        when(applicationRepository.findByIdAndUser_Id(6L, 7L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.create(6L, request())).isInstanceOf(ResourceNotFoundException.class);
    }

    // ---- update ----

    @Test
    void updateKeepsTheTypeAndTimeWhenLeftOutAndClearsTheOtherFields() {
        ApplicationActivity activity = existingActivity();

        service.update(5L, 40L, request());

        assertThat(activity.getActivityType()).isEqualTo(ActivityType.INTERVIEW);
        assertThat(activity.getOccurredAt()).isEqualTo(SCREEN_AT);
        assertThat(activity.getQuestionsAsked()).isNull();
        assertThat(activity.getNotes()).isNull();
        assertThat(activity.getSelfRating()).isNull();
    }

    @Test
    void updateTakesANewTypeAndTimeWhenSent() {
        ApplicationActivity activity = existingActivity();
        ActivityRequest request = request();
        request.setActivityType(ActivityType.EMAIL);
        request.setOccurredAt(Instant.parse("2026-10-10T09:00:00Z"));

        service.update(5L, 40L, request);

        assertThat(activity.getActivityType()).isEqualTo(ActivityType.EMAIL);
        assertThat(activity.getOccurredAt()).isEqualTo(Instant.parse("2026-10-10T09:00:00Z"));
    }

    @Test
    void updateWithoutAnEventIdUnlinksTheEvent() {
        ApplicationActivity activity = existingActivity();
        activity.setEvent(eventOnThisApplication(30L, "Technical interview"));

        service.update(5L, 40L, request());

        assertThat(activity.getEvent()).isNull();
    }

    @Test
    void updateCanLinkADifferentEventOfTheSameApplication() {
        ApplicationActivity activity = existingActivity();
        ApplicationEvent onsite = eventOnThisApplication(31L, "Onsite");
        ActivityRequest request = request();
        request.setEventId(31L);

        service.update(5L, 40L, request);

        assertThat(activity.getEvent()).isSameAs(onsite);
    }

    @Test
    void updateRefusesAnActivityThatIsNotOnThatApplication() {
        existingActivity();
        when(activityRepository.findByIdAndApplication_IdAndApplication_User_Id(40L, 6L, 7L))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.update(6L, 40L, request())).isInstanceOf(ResourceNotFoundException.class);
        verify(activityRepository, never()).saveAndFlush(any(ApplicationActivity.class));
    }

    // ---- read, delete ----

    @Test
    void listReturnsAPageOfNotes() {
        ApplicationActivity applicationActivity = existingActivity();
        when(activityRepository.findAllByApplication_IdAndApplication_User_Id(eq(5L), eq(7L), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(applicationActivity)));

        PageResponse<ActivityResponse> page = service.list(5L, 0, 20, "occurredAt", false);

        assertThat(page.getContent()).extracting(ActivityResponse::getTitle).containsExactly("Recruiter screen");
        assertThat(page.getTotalElements()).isEqualTo(1);
    }

    @Test
    void listRefusesSomeoneElsesApplication() {
        when(applicationRepository.existsByIdAndUser_Id(6L, 7L)).thenReturn(false);

        assertThatThrownBy(() -> service.list(6L, 0, 20, "occurredAt", false))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void listRefusesAFieldThatIsNotSortable() {
        assertThatThrownBy(() -> service.list(5L, 0, 20, "hashedPassword", true))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void getReturnsTheNote() {
        existingActivity();

        assertThat(service.get(5L, 40L).getTitle()).isEqualTo("Recruiter screen");
    }

    @Test
    void deleteRemovesTheNote() {
        ApplicationActivity activity = existingActivity();

        service.delete(5L, 40L);

        verify(activityRepository).delete(activity);
    }

    @Test
    void deleteRefusesANoteThatIsNotOnThatApplication() {
        when(activityRepository.findByIdAndApplication_IdAndApplication_User_Id(40L, 6L, 7L))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(6L, 40L)).isInstanceOf(ResourceNotFoundException.class);
        verify(activityRepository, never()).delete(any(ApplicationActivity.class));
    }
}
