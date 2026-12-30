package com.careercrack.careercrack.application;

import com.careercrack.careercrack.application.dto.StatusHistoryResponse;
import com.careercrack.careercrack.common.CentralMapperConfig;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface StatusHistoryMapper {

    StatusHistoryResponse toResponse(ApplicationStatusHistory history);
}
