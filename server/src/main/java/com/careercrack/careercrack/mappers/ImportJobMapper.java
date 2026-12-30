package com.careercrack.careercrack.mappers;

import com.careercrack.careercrack.common.CentralMapperConfig;
import com.careercrack.careercrack.dtos.ImportJobResponse;
import com.careercrack.careercrack.models.ImportJob;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface ImportJobMapper {

    ImportJobResponse toResponse(ImportJob importJob);
}
