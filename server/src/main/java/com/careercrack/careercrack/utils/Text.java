package com.careercrack.careercrack.utils;

public final class Text {

    private Text() {
    }

    /**
     * Lower case one letter at a time, as PostgreSQL's lower() does it. String.toLowerCase differs for a dotted
     * capital I and for a sigma that ends a word, and an address saved its way is never found again.
     */
    public static String lowerCase(String value) {
        return value.codePoints()
                .map(Character::toLowerCase)
                .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
                .toString();
    }

    /** Strips surrounding spaces and returns null if nothing is left, so "" and "   " are stored as no value. */
    public static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String stripped = value.strip();
        return stripped.isEmpty() ? null : stripped;
    }
}
