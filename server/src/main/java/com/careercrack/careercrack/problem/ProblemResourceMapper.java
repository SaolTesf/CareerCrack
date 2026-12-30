package com.careercrack.careercrack.problem;

import com.careercrack.careercrack.common.CentralMapperConfig;
import com.careercrack.careercrack.problem.dto.ProblemResourceResponse;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface ProblemResourceMapper {

    ProblemResourceResponse toDto(ProblemResource problemResource);
}
