package com.careercrack.careercrack.problem;

import com.careercrack.careercrack.problem.dto.ProblemResourceResponse;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface ProblemResourceMapper {

    ProblemResourceResponse toDto(ProblemResource problemResource);
}
