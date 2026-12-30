package com.careercrack.careercrack.exceptions;

import java.io.Serial;
import java.util.Map;

public class DuplicateResourceException extends RuntimeException {
    @Serial
    private static final long serialVersionUID = 1L;

    private final Map<String, String> fieldErrors;

    public DuplicateResourceException(String message) {
        this(message, null);
    }

    public DuplicateResourceException(String message, Map<String, String> fieldErrors) {
        super(message);
        this.fieldErrors = fieldErrors == null ? null : Map.copyOf(fieldErrors);
    }

    public Map<String, String> getFieldErrors() {
        return fieldErrors;
    }
}
