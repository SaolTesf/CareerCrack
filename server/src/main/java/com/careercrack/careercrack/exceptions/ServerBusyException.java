package com.careercrack.careercrack.exceptions;

import java.io.Serial;

/** The server cannot take the request now. Becomes a 503 answer that says to try again shortly. */
public class ServerBusyException extends RuntimeException {

    @Serial
    private static final long serialVersionUID = 1L;

    public ServerBusyException(String message) {
        super(message);
    }
}
