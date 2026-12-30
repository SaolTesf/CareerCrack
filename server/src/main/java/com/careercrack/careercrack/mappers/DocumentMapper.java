package com.careercrack.careercrack.mappers;

import com.careercrack.careercrack.common.CentralMapperConfig;
import com.careercrack.careercrack.dtos.DocumentResponse;
import com.careercrack.careercrack.models.Document;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface DocumentMapper {

    // DocumentResponse has no storageKey, so where a file lives on the server is never sent to the client
    DocumentResponse toResponse(Document document);
}
