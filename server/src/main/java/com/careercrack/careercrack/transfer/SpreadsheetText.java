package com.careercrack.careercrack.transfer;

/**
 * Spreadsheet programs run a cell that starts with = + - or @ as a formula. A company called "=HYPERLINK(...)" in an
 * exported file could therefore do things on the machine that opens it. Export puts a single quote in front of such text,
 * which makes every spreadsheet program show it as plain text, and import takes that quote off again so a file can make the round trip.
 */
public final class SpreadsheetText {

    // a tab or a carriage return in front can also hide a formula
    private static final String DANGEROUS_FIRST = "=+-@\t\r";

    private SpreadsheetText() {}

    public static String neutralize(String text) {
        if (text == null || text.isEmpty()) {
            return text;
        }
        return DANGEROUS_FIRST.indexOf(text.charAt(0)) >= 0 ? "'" + text : text;
    }

    public static String restore(String text) {
        if (text != null
                && text.length() > 1
                && text.charAt(0) == '\''
                && DANGEROUS_FIRST.indexOf(text.charAt(1)) >= 0) {
            return text.substring(1);
        }
        return text;
    }
}
