package com.careercrack.careercrack.user;

import com.careercrack.careercrack.common.CentralMapperConfig;
import com.careercrack.careercrack.user.dto.UserResponse;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface UserMapper {
    UserResponse toDto(User user);
}
