package com.careercrack.careercrack.mappers;

import com.careercrack.careercrack.dtos.TagResponse;
import com.careercrack.careercrack.models.Tag;
import java.util.List;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface TagMapper {
    List<TagResponse> toDto(List<Tag> tags);
}
