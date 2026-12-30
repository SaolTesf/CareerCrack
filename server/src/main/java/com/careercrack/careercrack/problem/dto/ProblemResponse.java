package com.careercrack.careercrack.problem.dto;

import com.careercrack.careercrack.problem.Category;
import com.careercrack.careercrack.problem.Status;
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
    private Category categoryName;
    private String title;
    private String externalLink;
    private String difficulty;
    private Status status;
    private String description;
    private String solution;
    private String code;
    private String codeLanguage;
    private Instant createdAt;
    private Instant updatedAt;
    private List<String> tags;
}
