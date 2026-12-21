package com.careercrack.careercrack.dtos;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.careercrack.careercrack.validation.PasswordRules;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = true)
public record ChangePasswordRequest(
        @NotBlank(message = "Current password is required")
        String currentPassword,

        @NotBlank(message = "New password is required")
        @Size(min = PasswordRules.MIN_LENGTH, message = "Password must be at least 8 characters")
        String newPassword
) {
}
