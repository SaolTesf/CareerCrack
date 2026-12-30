package com.careercrack.careercrack.services;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.dtos.EventRequest;
import com.careercrack.careercrack.dtos.EventResponse;
import com.careercrack.careercrack.mappers.EventMapper;
import com.careercrack.careercrack.models.ApplicationEvent;
import com.careercrack.careercrack.models.JobApplication;
import com.careercrack.careercrack.repositories.ApplicationEventRepository;
import com.careercrack.careercrack.repositories.JobApplicationRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ApplicationEventService {

    // what the calendar shows when no dates are given, and the longest window it will return
    private static final Duration DEFAULT_CALENDAR_WINDOW = Duration.ofDays(30);
    private static final Duration MAX_CALENDAR_WINDOW = Duration.ofDays(366);

    private final ApplicationEventRepository eventRepository;
    private final JobApplicationRepository applicationRepository;
    private final EventMapper eventMapper;
    private final CurrentUserService currentUserService;

    public ApplicationEventService(
            ApplicationEventRepository eventRepository,
            JobApplicationRepository applicationRepository,
            EventMapper eventMapper,
            CurrentUserService currentUserService) {
        this.eventRepository = eventRepository;
        this.applicationRepository = applicationRepository;
        this.eventMapper = eventMapper;
        this.currentUserService = currentUserService;
    }

    // ---- events of one application ----

    @Transactional(readOnly = true)
    public List<EventResponse> listForApplication(Long applicationId) {
        Long userId = currentUserService.getCurrentUserId();
        if (!applicationRepository.existsByIdAndUser_Id(applicationId, userId)) {
            throw new ResourceNotFoundException("Application not found");
        }
        return eventRepository.findAllForApplication(applicationId, userId).stream()
                .map(eventMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public EventResponse get(Long applicationId, Long eventId) {
        return eventMapper.toResponse(getOwned(applicationId, eventId, currentUserService.getCurrentUserId()));
    }

    @Transactional
    public EventResponse create(Long applicationId, EventRequest request) {
        JobApplication application = applicationRepository
                .findByIdAndUser_Id(applicationId, currentUserService.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Application not found"));
        ApplicationEvent event = eventMapper.toEntity(request);
        event.setApplication(application);
        return eventMapper.toResponse(eventRepository.save(event));
    }

    /**
     * Replaces every field except "completed", which is kept when the request leaves it out.
     * Moving the event or its reminder to another time clears the "reminder sent" mark, so the reminder goes out again.
     */
    @Transactional
    public EventResponse update(Long applicationId, Long eventId, EventRequest request) {
        ApplicationEvent event = getOwned(applicationId, eventId, currentUserService.getCurrentUserId());

        Instant oldEventAt = event.getEventAt();
        Instant oldRemindAt = event.getRemindAt();
        eventMapper.updateEntity(request, event);
        if (!Objects.equals(oldEventAt, event.getEventAt()) || !Objects.equals(oldRemindAt, event.getRemindAt())) {
            event.setReminderSentAt(null);
        }
        return eventMapper.toResponse(eventRepository.saveAndFlush(event));
    }

    @Transactional
    public void delete(Long applicationId, Long eventId) {
        // notes that were linked to this event keep existing: the database just clears their link
        eventRepository.delete(getOwned(applicationId, eventId, currentUserService.getCurrentUserId()));
    }

    // ---- across applications ----

    /** Ticks an event off (or back on). Works by event id, for a checkbox on a calendar or dashboard. */
    @Transactional
    public EventResponse setCompleted(Long eventId, boolean completed) {
        ApplicationEvent event = eventRepository
                .findByIdAndApplication_User_Id(eventId, currentUserService.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Event not found"));
        event.setCompleted(completed);
        return eventMapper.toResponse(eventRepository.saveAndFlush(event));
    }

    /**
     * Every event in a window, soonest first. With no dates it shows the next 30 days from now.
     * The window cannot be longer than 366 days. includeCompleted=false leaves out events that are ticked off.
     */
    @Transactional(readOnly = true)
    public List<EventResponse> calendar(Instant from, Instant to, boolean includeCompleted) {
        Instant start = from != null ? from : Instant.now();
        Instant end = to != null ? to : start.plus(DEFAULT_CALENDAR_WINDOW);
        if (!end.isAfter(start)) {
            throw new BadRequestException("'to' must be after 'from'");
        }
        if (Duration.between(start, end).compareTo(MAX_CALENDAR_WINDOW) > 0) {
            throw new BadRequestException("The window cannot be longer than 366 days");
        }
        Long userId = currentUserService.getCurrentUserId();
        List<ApplicationEvent> events = includeCompleted
                ? eventRepository.findInRange(userId, start, end)
                : eventRepository.findUpcoming(userId, start, end);
        return events.stream().map(eventMapper::toResponse).toList();
    }

    // ---- helpers ----

    private ApplicationEvent getOwned(Long applicationId, Long eventId, Long userId) {
        return eventRepository
                .findByIdAndApplication_IdAndApplication_User_Id(eventId, applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found"));
    }
}
