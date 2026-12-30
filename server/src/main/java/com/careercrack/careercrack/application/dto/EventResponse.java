package com.careercrack.careercrack.application.dto;

import com.careercrack.careercrack.application.EventType;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** applicationId, roleTitle and companyName are included so a calendar or dashboard can show where each event belongs. */
@Getter
@Setter
@NoArgsConstructor
public class EventResponse {
    private Long id;
    private Long applicationId;
    private String roleTitle;
    private String companyName;
    private EventType eventType;
    private String title;
    private Instant eventAt;
    private String location;
    private Instant remindAt;
    private boolean completed;
    private String notes;
    private Instant createdAt;
    private Instant updatedAt;
}
