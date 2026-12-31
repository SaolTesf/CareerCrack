package com.careercrack.careercrack.dashboard;

import com.careercrack.careercrack.application.ApplicationEventRepository;
import com.careercrack.careercrack.application.ApplicationMapper;
import com.careercrack.careercrack.application.ApplicationStatus;
import com.careercrack.careercrack.application.EventMapper;
import com.careercrack.careercrack.application.JobApplicationRepository;
import com.careercrack.careercrack.application.dto.ApplicationSummaryResponse;
import com.careercrack.careercrack.application.dto.EventResponse;
import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.UserDay;
import com.careercrack.careercrack.dashboard.dto.DashboardResponse;
import com.careercrack.careercrack.dashboard.dto.FunnelResponse;
import com.careercrack.careercrack.dashboard.dto.StatusCountResponse;
import com.careercrack.careercrack.dashboard.dto.WeeklyCountResponse;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Everything the dashboard page shows, in one request. It is only reads: six small queries, all for the logged-in user.
 * Times are UTC. "This week" is the one the user's own date falls in, as it is for the dates on applications.
 */
@Service
public class DashboardService {

    private static final int WEEKS = 12;
    private static final Duration UPCOMING_WINDOW = Duration.ofDays(14);
    private static final int OVERDUE_LIMIT = 10;

    private final JobApplicationRepository applicationRepository;
    private final ApplicationEventRepository eventRepository;
    private final ApplicationMapper applicationMapper;
    private final EventMapper eventMapper;
    private final CurrentUserService currentUserService;
    private final UserDay userDay;
    private final Clock clock;

    @Autowired
    public DashboardService(
            JobApplicationRepository applicationRepository,
            ApplicationEventRepository eventRepository,
            ApplicationMapper applicationMapper,
            EventMapper eventMapper,
            CurrentUserService currentUserService,
            UserDay userDay) {
        this(
                applicationRepository,
                eventRepository,
                applicationMapper,
                eventMapper,
                currentUserService,
                userDay,
                Clock.systemUTC());
    }

    // for tests: a fixed clock
    DashboardService(
            JobApplicationRepository applicationRepository,
            ApplicationEventRepository eventRepository,
            ApplicationMapper applicationMapper,
            EventMapper eventMapper,
            CurrentUserService currentUserService,
            UserDay userDay,
            Clock clock) {
        this.applicationRepository = applicationRepository;
        this.eventRepository = eventRepository;
        this.applicationMapper = applicationMapper;
        this.eventMapper = eventMapper;
        this.currentUserService = currentUserService;
        this.userDay = userDay;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public DashboardResponse get() {
        Long userId = currentUserService.getCurrentUserId();
        Instant now = clock.instant();
        LocalDate today = userDay.today(clock);

        return new DashboardResponse(
                funnel(userId),
                countsByStatus(userId),
                appliedPerWeek(userId, today),
                upcomingEvents(userId, now),
                overdueEvents(userId, now),
                recentApplications(userId));
    }

    // ---- the pieces ----

    // sent, interviewed and offers, read from the database view; all zeros (and no rates) for a user with no
    // applications
    private FunnelResponse funnel(Long userId) {
        return applicationRepository
                .findFunnel(userId)
                .map(row -> FunnelResponse.of(
                        row.getTotal(),
                        row.getApplied(),
                        row.getInterviewed(),
                        row.getOffers(),
                        row.getRejected(),
                        row.getWithdrawn()))
                .orElseGet(FunnelResponse::empty);
    }

    // every stage in pipeline order; stages with no applications show 0 instead of being missing
    private List<StatusCountResponse> countsByStatus(Long userId) {
        Map<ApplicationStatus, Long> counts = new EnumMap<>(ApplicationStatus.class);
        for (JobApplicationRepository.StatusCount row : applicationRepository.getStatusCounts(userId)) {
            counts.put(row.getStatus(), row.getTotal());
        }
        return Arrays.stream(ApplicationStatus.values())
                .map(status -> new StatusCountResponse(status, counts.getOrDefault(status, 0L)))
                .toList();
    }

    // applications sent in each of the last 12 weeks (this week included), oldest first, weeks with none show 0
    private List<WeeklyCountResponse> appliedPerWeek(Long userId, LocalDate today) {
        LocalDate firstWeek = mondayOf(today).minusWeeks(WEEKS - 1L);
        Map<LocalDate, Long> perWeek = applicationRepository.findAppliedDatesSince(userId, firstWeek).stream()
                .collect(Collectors.groupingBy(DashboardService::mondayOf, Collectors.counting()));

        List<WeeklyCountResponse> weeks = new ArrayList<>();
        for (int i = 0; i < WEEKS; i++) {
            LocalDate weekStart = firstWeek.plusWeeks(i);
            // an applied date in the future falls outside these twelve weeks and is simply not counted
            weeks.add(new WeeklyCountResponse(weekStart, perWeek.getOrDefault(weekStart, 0L)));
        }
        return weeks;
    }

    // unfinished events in the next 14 days, soonest first
    private List<EventResponse> upcomingEvents(Long userId, Instant now) {
        return eventRepository.findUpcoming(userId, now, now.plus(UPCOMING_WINDOW)).stream()
                .map(eventMapper::toResponse)
                .toList();
    }

    // the latest 10 unfinished events that are already in the past, most recent first
    private List<EventResponse> overdueEvents(Long userId, Instant now) {
        return eventRepository.findOverdue(userId, now, PageRequest.of(0, OVERDUE_LIMIT)).stream()
                .map(eventMapper::toResponse)
                .toList();
    }

    // the five applications changed most recently
    private List<ApplicationSummaryResponse> recentApplications(Long userId) {
        return applicationRepository.findTop5ByUser_IdOrderByUpdatedAtDesc(userId).stream()
                .map(applicationMapper::toSummary)
                .toList();
    }

    private static LocalDate mondayOf(LocalDate date) {
        return date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }
}
