package com.careercrack.careercrack.common;

public final class PasswordRules {
    public static final int MIN_LENGTH = 8;
    /** BCrypt reads no further, so a longer new password is refused rather than cut. */
    public static final int MAX_BYTES = 72;
    /** No password that was ever accepted is longer, so anything beyond this is not even hashed. */
    public static final int MAX_INPUT_LENGTH = 1000;

    private PasswordRules() {}
}
