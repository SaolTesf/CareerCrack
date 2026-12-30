package com.careercrack.careercrack.problem;

import com.careercrack.careercrack.common.CentralMapperConfig;
import com.careercrack.careercrack.problem.dto.TagResponse;
import java.util.List;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface TagMapper {
    List<TagResponse> toDto(List<Tag> tags);
}
