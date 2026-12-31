package com.careercrack.careercrack.dashboard;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.careercrack.careercrack.application.ApplicationEvent;
import com.careercrack.careercrack.application.ApplicationEventRepository;
import com.careercrack.careercrack.application.ApplicationMapper;
import com.careercrack.careercrack.application.ApplicationStatus;
import com.careercrack.careercrack.application.EventMapper;
import com.careercrack.careercrack.application.JobApplication;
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
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Pageable;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DashboardServiceTest {

    // a Wednesday: its week starts on Monday 2026-11-16, and the 12 weeks start on Monday 2026-08-31
    private static final Instant NOW = Instant.parse("2026-11-18T10:00:00Z");
    private static final LocalDate FIRST_WEEK = LocalDate.of(2026, 8, 31);

    @Mock
    private JobApplicationRepository applicationRepository;

    @Mock
    private ApplicationEventRepository eventRepository;

    @Mock
    private ApplicationMapper applicationMapper;

    @Mock
    private EventMapper eventMapper;

    @Mock
    private CurrentUserService currentUserService;

    private DashboardService service;

    @BeforeEach
    void setUp() {
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        when(applicationMapper.toSummary(any(JobApplication.class))).thenAnswer(invocation -> {
            JobApplication application = invocation.getArgument(0);
            ApplicationSummaryResponse summary = new ApplicationSummaryResponse();
            summary.setId(application.getId());
            return summary;
        });
        when(eventMapper.toResponse(any(ApplicationEvent.class))).thenAnswer(invocation -> {
            ApplicationEvent event = invocation.getArgument(0);
            EventResponse response = new EventResponse();
            response.setId(event.getId());
            response.setTitle(event.getTitle());
            return response;
        });
        service = serviceAt(NOW);
    }

    // ---- helpers ----

    private DashboardService serviceAt(Instant now) {
        return new DashboardService(
                applicationRepository,
                eventRepository,
                applicationMapper,
                eventMapper,
                currentUserService,
                new UserDay(),
                Clock.fixed(now, ZoneOffset.UTC));
    }

    private static JobApplicationRepository.FunnelRow funnelRow(
            long total, long applied, long interviewed, long offers, long rejected, long withdrawn) {
        JobApplicationRepository.FunnelRow row = mock(JobApplicationRepository.FunnelRow.class);
        when(row.getTotal()).thenReturn(total);
        when(row.getApplied()).thenReturn(applied);
        when(row.getInterviewed()).thenReturn(interviewed);
        when(row.getOffers()).thenReturn(offers);
        when(row.getRejected()).thenReturn(rejected);
        when(row.getWithdrawn()).thenReturn(withdrawn);
        return row;
    }

    private static JobApplicationRepository.StatusCount statusCount(ApplicationStatus status, long total) {
        JobApplicationRepository.StatusCount row = mock(JobApplicationRepository.StatusCount.class);
        when(row.getStatus()).thenReturn(status);
        when(row.getTotal()).thenReturn(total);
        return row;
    }

    private static JobApplication application(Long id) {
        JobApplication application = new JobApplication();
        application.setId(id);
        return application;
    }

    private static ApplicationEvent event(Long id, String title) {
        ApplicationEvent event = new ApplicationEvent();
        event.setId(id);
        event.setTitle(title);
        return event;
    }

    private static WeeklyCountResponse week(List<WeeklyCountResponse> weeks, LocalDate weekStart) {
        return weeks.stream()
                .filter(w -> w.getWeekStart().equals(weekStart))
                .findFirst()
                .orElseThrow();
    }

    // ---- funnel ----

    @Test
    void theFunnelComesFromTheViewWithItsRates() {
        JobApplicationRepository.FunnelRow funnelRow = funnelRow(5, 4, 3, 1, 1, 0);
        when(applicationRepository.findFunnel(7L)).thenReturn(Optional.of(funnelRow));

        FunnelResponse funnel = service.get().getFunnel();

        assertThat(funnel.getTotal()).isEqualTo(5);
        assertThat(funnel.getApplied()).isEqualTo(4);
        assertThat(funnel.getInterviewed()).isEqualTo(3);
        assertThat(funnel.getOffers()).isEqualTo(1);
        assertThat(funnel.getRejected()).isEqualTo(1);
        assertThat(funnel.getWithdrawn()).isEqualTo(0);
        assertThat(funnel.getInterviewRate()).isEqualTo(0.75);
        assertThat(funnel.getOfferRate()).isEqualTo(0.25);
    }

    @Test
    void aUserWithNoApplicationsGetsAllZerosAndNoRates() {
        when(applicationRepository.findFunnel(7L)).thenReturn(Optional.empty());

        FunnelResponse funnel = service.get().getFunnel();

        assertThat(funnel.getTotal()).isEqualTo(0);
        assertThat(funnel.getInterviewRate()).isNull();
        assertThat(funnel.getOfferRate()).isNull();
    }

    // ---- counts per stage ----

    @Test
    void countsPerStageListEverySixStagesInOrderWithZerosFilledIn() {
        List<JobApplicationRepository.StatusCount> statusCounts =
                List.of(statusCount(ApplicationStatus.APPLIED, 2), statusCount(ApplicationStatus.REJECTED, 1));

        when(applicationRepository.getStatusCounts(7L)).thenReturn(statusCounts);

        List<StatusCountResponse> counts = service.get().getByStatus();

        assertThat(counts).extracting(StatusCountResponse::getStatus).containsExactly(ApplicationStatus.values());
        assertThat(counts).extracting(StatusCountResponse::getCount).containsExactly(0L, 2L, 0L, 0L, 1L, 0L);
    }

    // ---- applications per week ----

    @Test
    void thisWeekIsTheWeekOfTheUsersOwnDate() {
        // Sunday evening in UTC is already Monday the 23rd in Sydney
        service = serviceAt(Instant.parse("2026-11-22T22:00:00Z"));
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(UserDay.TIME_ZONE_HEADER, "Australia/Sydney");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        try {
            List<WeeklyCountResponse> weeks = service.get().getAppliedPerWeek();

            assertThat(weeks.get(11).getWeekStart()).isEqualTo(LocalDate.of(2026, 11, 23));
        } finally {
            RequestContextHolder.resetRequestAttributes();
        }
    }

    @Test
    void appliedPerWeekCoversTheLast12WeeksOldestFirstWithZerosAndIgnoresTheFuture() {
        when(applicationRepository.findAppliedDatesSince(7L, FIRST_WEEK))
                .thenReturn(List.of(
                        LocalDate.of(2026, 11, 16),
                        LocalDate.of(2026, 11, 18), // this week
                        LocalDate.of(2026, 11, 10), // last week
                        LocalDate.of(2026, 9, 1), // the first of the 12 weeks
                        LocalDate.of(2026, 12, 1))); // in the future: not counted

        List<WeeklyCountResponse> weeks = service.get().getAppliedPerWeek();

        assertThat(weeks).hasSize(12);
        assertThat(weeks.get(0).getWeekStart()).isEqualTo(FIRST_WEEK);
        assertThat(weeks.get(11).getWeekStart()).isEqualTo(LocalDate.of(2026, 11, 16));
        assertThat(week(weeks, LocalDate.of(2026, 8, 31)).getCount()).isEqualTo(1);
        assertThat(week(weeks, LocalDate.of(2026, 11, 9)).getCount()).isEqualTo(1);
        assertThat(week(weeks, LocalDate.of(2026, 11, 16)).getCount()).isEqualTo(2);
        assertThat(weeks.stream().mapToLong(WeeklyCountResponse::getCount).sum())
                .isEqualTo(4);
        verify(applicationRepository).findAppliedDatesSince(7L, FIRST_WEEK);
    }

    @Test
    void aWeekStartsOnMondayEvenWhenTodayIsASunday() {
        service = serviceAt(Instant.parse("2026-11-22T23:30:00Z")); // a Sunday

        List<WeeklyCountResponse> weeks = service.get().getAppliedPerWeek();

        assertThat(weeks.get(11).getWeekStart()).isEqualTo(LocalDate.of(2026, 11, 16));
        assertThat(weeks.get(0).getWeekStart()).isEqualTo(FIRST_WEEK);
    }

    // ---- events and applications ----

    @Test
    void upcomingEventsAreTheNext14DaysFromNow() {
        when(eventRepository.findUpcoming(7L, NOW, NOW.plus(Duration.ofDays(14))))
                .thenReturn(List.of(event(1L, "Phone screen"), event(2L, "Take-home due")));

        List<EventResponse> upcoming = service.get().getUpcomingEvents();

        assertThat(upcoming).extracting(EventResponse::getTitle).containsExactly("Phone screen", "Take-home due");
    }

    @Test
    void overdueEventsAreTheLatestTenThatAreBeforeNow() {
        when(eventRepository.findOverdue(eq(7L), eq(NOW), any(Pageable.class)))
                .thenReturn(List.of(event(3L, "Follow up")));

        List<EventResponse> overdue = service.get().getOverdueEvents();

        assertThat(overdue).extracting(EventResponse::getTitle).containsExactly("Follow up");
        ArgumentCaptor<Pageable> page = ArgumentCaptor.forClass(Pageable.class);
        verify(eventRepository).findOverdue(eq(7L), eq(NOW), page.capture());
        assertThat(page.getValue().getPageNumber()).isEqualTo(0);
        assertThat(page.getValue().getPageSize()).isEqualTo(10);
    }

    @Test
    void recentApplicationsAreTheFiveUpdatedMostRecently() {
        when(applicationRepository.findTop5ByUser_IdOrderByUpdatedAtDesc(7L))
                .thenReturn(List.of(application(9L), application(4L)));

        DashboardResponse dashboard = service.get();

        assertThat(dashboard.getRecentApplications())
                .extracting(ApplicationSummaryResponse::getId)
                .containsExactly(9L, 4L);
    }

    @Test
    void anEmptyAccountStillGetsAFullDashboard() {
        DashboardResponse dashboard = service.get();

        assertThat(dashboard.getByStatus()).hasSize(6);
        assertThat(dashboard.getAppliedPerWeek()).hasSize(12);
        assertThat(dashboard.getUpcomingEvents()).isEmpty();
        assertThat(dashboard.getOverdueEvents()).isEmpty();
        assertThat(dashboard.getRecentApplications()).isEmpty();
    }
}
