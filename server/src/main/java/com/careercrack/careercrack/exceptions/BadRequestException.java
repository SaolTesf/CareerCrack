package com.careercrack.careercrack.exceptions;

import java.io.Serial;
import java.util.Map;

public class BadRequestException extends RuntimeException {
    @Serial
    private static final long serialVersionUID = 1L;

    private final Map<String, String> fieldErrors;

    public BadRequestException(String message) {
        this(message, null);
    }

    public BadRequestException(String message, Map<String, String> fieldErrors) {
        super(message);
        this.fieldErrors = fieldErrors == null ? null : Map.copyOf(fieldErrors);
    }

    public Map<String, String> getFieldErrors() {
        return fieldErrors;
    }
}
