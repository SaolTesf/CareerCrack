package com.careercrack.careercrack.exceptions;

import java.io.Serial;

/** A stored file could not be written or read. It is a server problem, so it becomes a 500 with a generic message. */
public class StorageException extends RuntimeException {
    @Serial
    private static final long serialVersionUID = 1L;

    public StorageException(String message, Throwable cause) {
        super(message, cause);
    }
}
