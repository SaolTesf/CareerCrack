package com.careercrack.careercrack.mappers;

import com.careercrack.careercrack.dtos.EventRequest;
import com.careercrack.careercrack.dtos.EventResponse;
import com.careercrack.careercrack.enums.EventType;
import com.careercrack.careercrack.models.ApplicationEvent;
import com.careercrack.careercrack.models.Company;
import com.careercrack.careercrack.models.JobApplication;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

class EventMapperTest {

    private static final Instant INTERVIEW_AT = Instant.parse("2026-11-03T19:00:00Z");
    private static final Instant REMIND_AT = Instant.parse("2026-11-02T19:00:00Z");
    private static final Instant SENT_AT = Instant.parse("2026-11-02T19:00:05Z");

    private final EventMapper mapper = Mappers.getMapper(EventMapper.class);

    private static EventRequest request() {
        EventRequest request = new EventRequest();
        request.setEventType(EventType.INTERVIEW);
        request.setTitle("  Technical interview ");
        request.setEventAt(INTERVIEW_AT);
        return request;
    }

    @Test
    void toEntityTrimsTextAndStoresBlankAsNull() {
        EventRequest request = request();
        request.setLocation("   ");
        request.setNotes("  bring a laptop ");

        ApplicationEvent entity = mapper.toEntity(request);

        assertThat(entity.getTitle()).isEqualTo("Technical interview");
        assertThat(entity.getLocation()).isNull();
        assertThat(entity.getNotes()).isEqualTo("bring a laptop");
        assertThat(entity.getEventAt()).isEqualTo(INTERVIEW_AT);
    }

    @Test
    void toEntityStartsUncompletedWithoutAReminderSentMarkOrAnApplication() {
        ApplicationEvent entity = mapper.toEntity(request());

        assertThat(entity.isCompleted()).isFalse();
        assertThat(entity.getReminderSentAt()).isNull();
        assertThat(entity.getApplication()).isNull();
        assertThat(entity.getId()).isNull();
    }

    @Test
    void toEntityTakesCompletedWhenTheRequestSendsIt() {
        EventRequest request = request();
        request.setCompleted(true);

        assertThat(mapper.toEntity(request).isCompleted()).isTrue();
    }

    @Test
    void updateEntityKeepsCompletedWhenTheRequestLeavesItOut() {
        ApplicationEvent existing = new ApplicationEvent();
        existing.setCompleted(true);

        mapper.updateEntity(request(), existing);
        assertThat(existing.isCompleted()).isTrue();

        EventRequest untick = request();
        untick.setCompleted(false);
        mapper.updateEntity(untick, existing);
        assertThat(existing.isCompleted()).isFalse();
    }

    @Test
    void updateEntityReplacesTheOtherFieldsSoNullsClearThemButLeavesTheReminderMark() {
        ApplicationEvent existing = new ApplicationEvent();
        existing.setId(11L);
        existing.setLocation("https://meet.example.com/abc");
        existing.setNotes("old notes");
        existing.setRemindAt(REMIND_AT);
        existing.setReminderSentAt(SENT_AT);

        mapper.updateEntity(request(), existing);

        assertThat(existing.getLocation()).isNull();
        assertThat(existing.getNotes()).isNull();
        assertThat(existing.getRemindAt()).isNull();
        // clearing the mark when an event is rescheduled is the service's job
        assertThat(existing.getReminderSentAt()).isEqualTo(SENT_AT);
        assertThat(existing.getId()).isEqualTo(11L);
    }

    @Test
    void toResponseCarriesTheApplicationContext() {
        Company acme = new Company();
        acme.setId(3L);
        acme.setName("Acme");
        JobApplication application = new JobApplication();
        application.setId(5L);
        application.setRoleTitle("Backend Engineer");
        application.setCompany(acme);
        ApplicationEvent event = new ApplicationEvent();
        event.setId(11L);
        event.setApplication(application);
        event.setEventType(EventType.ASSESSMENT);
        event.setTitle("Take-home due");
        event.setCompleted(true);

        EventResponse response = mapper.toResponse(event);

        assertThat(response.getId()).isEqualTo(11L);
        assertThat(response.getApplicationId()).isEqualTo(5L);
        assertThat(response.getRoleTitle()).isEqualTo("Backend Engineer");
        assertThat(response.getCompanyName()).isEqualTo("Acme");
        assertThat(response.getEventType()).isEqualTo(EventType.ASSESSMENT);
        assertThat(response.isCompleted()).isTrue();
    }
}
