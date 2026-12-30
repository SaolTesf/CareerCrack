package com.careercrack.careercrack.transfer;

import com.careercrack.careercrack.common.CentralMapperConfig;
import com.careercrack.careercrack.transfer.dto.ImportJobResponse;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface ImportJobMapper {

    ImportJobResponse toResponse(ImportJob importJob);
}
