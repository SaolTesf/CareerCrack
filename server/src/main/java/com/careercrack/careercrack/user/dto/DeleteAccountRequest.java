package com.careercrack.careercrack.user.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;

@JsonIgnoreProperties(ignoreUnknown = true)
public record DeleteAccountRequest(
        @NotBlank(message = "Password is required") String password) {}
