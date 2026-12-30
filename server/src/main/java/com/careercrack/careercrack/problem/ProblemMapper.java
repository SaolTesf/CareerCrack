package com.careercrack.careercrack.problem;

import com.careercrack.careercrack.common.CentralMapperConfig;
import com.careercrack.careercrack.problem.dto.ProblemResponse;
import java.util.ArrayList;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(config = CentralMapperConfig.class)
public interface ProblemMapper {

    @Mapping(source = "user.id", target = "userId")
    @Mapping(source = "problemCategory.name", target = "categoryName")
    ProblemResponse toDto(Problem problem);

    default List<String> mapTags(List<Tag> tags) {
        if (tags == null) {
            return new ArrayList<>();
        }
        return tags.stream().map(Tag::getName).toList();
    }
}
