package com.careercrack.careercrack.common;

public class ResourceNotFoundException extends RuntimeException {
    private static final long serialVersionUID =
            1L; // fixes "serializable class com.careercrack.careercrack.common.ResourceNotFoundException has no
    // definition of serialVersionUID"

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
