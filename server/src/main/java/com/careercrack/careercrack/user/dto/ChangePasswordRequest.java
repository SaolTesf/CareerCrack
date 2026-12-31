package com.careercrack.careercrack.user.dto;

import com.careercrack.careercrack.common.NewPassword;
import com.careercrack.careercrack.common.PasswordRules;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = true)
public record ChangePasswordRequest(
        @NotBlank(message = "Current password is required")
        @Size(max = PasswordRules.MAX_INPUT_LENGTH, message = "Password is too long")
        String currentPassword,

        @NotBlank(message = "New password is required")
        @Size(min = PasswordRules.MIN_LENGTH, message = "Password must be at least 8 characters")
        @NewPassword
        String newPassword) {}
