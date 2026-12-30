package com.careercrack.careercrack.dashboard.dto;

import java.time.LocalDate;
import lombok.AllArgsConstructor;
import lombok.Getter;

/** Applications sent in one week, for a bar chart. weekStart is that week's Monday. */
@Getter
@AllArgsConstructor
public class WeeklyCountResponse {
    private final LocalDate weekStart;
    private final long count;
}
