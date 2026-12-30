package com.careercrack.careercrack.user;

import com.careercrack.careercrack.user.dto.UserResponse;
import java.util.List;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface UserMapper {
    UserResponse toDto(User user);

    List<UserResponse> toDto(List<User> users);
}
