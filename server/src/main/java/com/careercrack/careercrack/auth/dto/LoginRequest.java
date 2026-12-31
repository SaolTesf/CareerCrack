package com.careercrack.careercrack.auth.dto;

import com.careercrack.careercrack.common.PasswordRules;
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
    @Size(max = PasswordRules.MAX_INPUT_LENGTH, message = "Password is too long")
    private String password;
}
