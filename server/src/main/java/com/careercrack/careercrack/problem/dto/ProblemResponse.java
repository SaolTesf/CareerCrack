package com.careercrack.careercrack.problem.dto;

import java.time.Instant;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
public class ProblemResponse {
    private Long id;
    private Long userId;
    private String categoryName;
    private String title;
    private String externalLink;
    private String difficulty;
    private String status;
    private String description;
    private String solution;
    private String code;
    private String codeLanguage;
    private Instant createdAt;
    private Instant updatedAt;
    private List<String> tags;
}
