package com.careercrack.careercrack.user.dto;

import com.careercrack.careercrack.common.PasswordRules;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = true)
public record DeleteAccountRequest(
        @NotBlank(message = "Password is required")
        @Size(max = PasswordRules.MAX_INPUT_LENGTH, message = "Password is too long")
        String password) {}
