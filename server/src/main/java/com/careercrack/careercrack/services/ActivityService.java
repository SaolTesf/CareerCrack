package com.careercrack.careercrack.services;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.PageRequests;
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
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The log of an application: interview notes, questions asked, calls and emails. */
@Service
public class ActivityService {

    private static final Set<String> SORT_FIELDS =
            Set.of("occurredAt", "createdAt", "title", "activityType", "selfRating");

    private final ApplicationActivityRepository activityRepository;
    private final ApplicationEventRepository eventRepository;
    private final JobApplicationRepository applicationRepository;
    private final ActivityMapper activityMapper;
    private final CurrentUserService currentUserService;

    public ActivityService(
            ApplicationActivityRepository activityRepository,
            ApplicationEventRepository eventRepository,
            JobApplicationRepository applicationRepository,
            ActivityMapper activityMapper,
            CurrentUserService currentUserService) {
        this.activityRepository = activityRepository;
        this.eventRepository = eventRepository;
        this.applicationRepository = applicationRepository;
        this.activityMapper = activityMapper;
        this.currentUserService = currentUserService;
    }

    /** One page of notes, newest first unless sortBy and ascending say otherwise. */
    @Transactional(readOnly = true)
    public PageResponse<ActivityResponse> list(
            Long applicationId, int page, int size, String sortBy, boolean ascending) {
        Long userId = currentUserService.getCurrentUserId();
        if (!applicationRepository.existsByIdAndUser_Id(applicationId, userId)) {
            throw new ResourceNotFoundException("Application not found");
        }
        Pageable pageable = PageRequests.of(page, size, sortBy, ascending, SORT_FIELDS);
        return PageResponse.from(activityRepository
                .findAllByApplication_IdAndApplication_User_Id(applicationId, userId, pageable)
                .map(activityMapper::toResponse));
    }

    @Transactional(readOnly = true)
    public ActivityResponse get(Long applicationId, Long activityId) {
        return activityMapper.toResponse(getOwned(applicationId, activityId, currentUserService.getCurrentUserId()));
    }

    /** A new note is a NOTE that happened now, unless the request says otherwise. */
    @Transactional
    public ActivityResponse create(Long applicationId, ActivityRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        JobApplication application = applicationRepository
                .findByIdAndUser_Id(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found"));
        ApplicationEvent event = resolveEvent(applicationId, userId, request.getEventId());

        ApplicationActivity activity = activityMapper.toEntity(request);
        activity.setApplication(application);
        activity.setEvent(event);
        if (activity.getActivityType() == null) {
            activity.setActivityType(ActivityType.NOTE);
        }
        if (activity.getOccurredAt() == null) {
            activity.setOccurredAt(Instant.now());
        }
        return activityMapper.toResponse(activityRepository.save(activity));
    }

    /**
     * Replaces every field. The type and the time are kept when the request leaves them out,
     * and a request without an eventId unlinks the note from its event.
     */
    @Transactional
    public ActivityResponse update(Long applicationId, Long activityId, ActivityRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        ApplicationActivity activity = getOwned(applicationId, activityId, userId);
        ApplicationEvent event = resolveEvent(applicationId, userId, request.getEventId());

        ActivityType oldType = activity.getActivityType();
        Instant oldOccurredAt = activity.getOccurredAt();
        activityMapper.updateEntity(request, activity);
        if (request.getActivityType() == null) {
            activity.setActivityType(oldType);
        }
        if (request.getOccurredAt() == null) {
            activity.setOccurredAt(oldOccurredAt);
        }
        activity.setEvent(event);
        return activityMapper.toResponse(activityRepository.saveAndFlush(activity));
    }

    @Transactional
    public void delete(Long applicationId, Long activityId) {
        activityRepository.delete(getOwned(applicationId, activityId, currentUserService.getCurrentUserId()));
    }

    // ---- helpers ----

    private ApplicationActivity getOwned(Long applicationId, Long activityId, Long userId) {
        return activityRepository
                .findByIdAndApplication_IdAndApplication_User_Id(activityId, applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Activity not found"));
    }

    // A note can only be linked to an event of the same application. The same message covers an event that does not
    // exist and one that belongs to someone else, so ids cannot be probed.
    private ApplicationEvent resolveEvent(Long applicationId, Long userId, Long eventId) {
        if (eventId == null) {
            return null;
        }
        return eventRepository
                .findByIdAndApplication_IdAndApplication_User_Id(eventId, applicationId, userId)
                .orElseThrow(() -> new BadRequestException("The event does not belong to this application"));
    }
}
