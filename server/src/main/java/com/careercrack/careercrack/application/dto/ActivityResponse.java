package com.careercrack.careercrack.application.dto;

import com.careercrack.careercrack.application.ActivityType;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class ActivityResponse {
    private Long id;
    private Long applicationId;
    // the scheduled interview this note is about, if any
    private Long eventId;
    private String eventTitle;
    private ActivityType activityType;
    private String title;
    private Instant occurredAt;
    private String questionsAsked;
    private String notes;
    private Short selfRating;
    private Instant createdAt;
    private Instant updatedAt;
}
