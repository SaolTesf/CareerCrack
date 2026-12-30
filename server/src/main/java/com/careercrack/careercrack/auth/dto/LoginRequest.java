package com.careercrack.careercrack.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LoginRequest {
    @NotBlank(message = "Username or email is required")
    // no account has a longer one, and whatever is sent here is looked up
    @Size(max = 255, message = "Username or email is too long")
    private String identifier;

    @NotBlank(message = "Password is required")
    private String password;
}
