package com.careercrack.careercrack.mappers;

import com.careercrack.careercrack.dtos.ActivityRequest;
import com.careercrack.careercrack.dtos.ActivityResponse;
import com.careercrack.careercrack.enums.ActivityType;
import com.careercrack.careercrack.models.ApplicationActivity;
import com.careercrack.careercrack.models.ApplicationEvent;
import com.careercrack.careercrack.models.JobApplication;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

class ActivityMapperTest {

    private final ActivityMapper mapper = Mappers.getMapper(ActivityMapper.class);

    private static ActivityRequest request() {
        ActivityRequest request = new ActivityRequest();
        request.setTitle("  Recruiter screen ");
        return request;
    }

    @Test
    void toEntityTrimsTextAndStoresBlankAsNull() {
        ActivityRequest request = request();
        request.setQuestionsAsked("   ");
        request.setNotes("  went well ");
        request.setSelfRating((short) 4);

        ApplicationActivity entity = mapper.toEntity(request);

        assertThat(entity.getTitle()).isEqualTo("Recruiter screen");
        assertThat(entity.getQuestionsAsked()).isNull();
        assertThat(entity.getNotes()).isEqualTo("went well");
        assertThat(entity.getSelfRating()).isEqualTo((short) 4);
    }

    @Test
    void toEntityLeavesTheApplicationEventTypeAndTimeToTheService() {
        ActivityRequest request = request();
        request.setEventId(30L);

        ApplicationActivity entity = mapper.toEntity(request);

        assertThat(entity.getApplication()).isNull();
        assertThat(entity.getEvent()).isNull();
        // null on purpose: the service fills the defaults on create and keeps the old values on edit
        assertThat(entity.getActivityType()).isNull();
        assertThat(entity.getOccurredAt()).isNull();
    }

    @Test
    void toResponseFlattensTheApplicationAndTheLinkedEvent() {
        JobApplication application = new JobApplication();
        application.setId(5L);
        ApplicationEvent event = new ApplicationEvent();
        event.setId(30L);
        event.setTitle("Technical interview");
        ApplicationActivity activity = new ApplicationActivity();
        activity.setId(40L);
        activity.setApplication(application);
        activity.setEvent(event);
        activity.setActivityType(ActivityType.INTERVIEW);
        activity.setTitle("Round 1");
        activity.setOccurredAt(Instant.parse("2026-11-03T20:00:00Z"));

        ActivityResponse response = mapper.toResponse(activity);

        assertThat(response.getId()).isEqualTo(40L);
        assertThat(response.getApplicationId()).isEqualTo(5L);
        assertThat(response.getEventId()).isEqualTo(30L);
        assertThat(response.getEventTitle()).isEqualTo("Technical interview");
        assertThat(response.getActivityType()).isEqualTo(ActivityType.INTERVIEW);
    }

    @Test
    void toResponseWithoutALinkedEventHasEmptyEventFields() {
        JobApplication application = new JobApplication();
        application.setId(5L);
        ApplicationActivity activity = new ApplicationActivity();
        activity.setApplication(application);
        activity.setTitle("Thank-you email");

        ActivityResponse response = mapper.toResponse(activity);

        assertThat(response.getEventId()).isNull();
        assertThat(response.getEventTitle()).isNull();
    }
}
