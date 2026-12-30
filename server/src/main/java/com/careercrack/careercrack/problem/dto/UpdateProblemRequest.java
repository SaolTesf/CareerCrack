package com.careercrack.careercrack.problem.dto;

import com.careercrack.careercrack.problem.Category;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Every field is optional. A field that is left out (null) is not changed.
 * For tags: leave it out to keep the problem's tags as they are; send a list to make the tags exactly that list
 * (an empty list removes them all).
 */
@NoArgsConstructor
@AllArgsConstructor
@Getter
@Setter
public class UpdateProblemRequest {

    private Category category;

    @Size(min = 5, max = 255, message = "Title must be between 5 and 255 characters")
    private String title;

    @Size(max = 2048, message = "Link must be at most 2048 characters")
    @Pattern(regexp = "^(https?://\\S+)?$", message = "Link must start with http:// or https://")
    private String externalLink;

    @Size(max = 10, message = "Difficulty must be at most 10 characters")
    private String difficulty;

    @Size(min = 4, max = 20, message = "Status must be between 4 and 20 characters")
    private String status;

    @Size(max = 20000, message = "Description must be at most 20000 characters")
    private String description;

    @Size(max = 20000, message = "Solution must be at most 20000 characters")
    private String solution;

    @Size(max = 20000, message = "Code must be at most 20000 characters")
    private String code;

    @Pattern(regexp = "^(python|java|javascript|typescript|cpp|go)?$", message = "Unsupported code language")
    private String codeLanguage;

    @Size(max = 20, message = "A problem can have at most 20 tags")
    private List<@Size(max = 50, message = "Tag names can be at most 50 characters") String> tags;
}
