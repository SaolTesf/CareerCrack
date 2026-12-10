package com.careercrack.careercrack.utils;

import com.careercrack.careercrack.enums.ImportFormat;
import com.careercrack.careercrack.exceptions.BadRequestException;

import java.util.Locale;

/** The two spreadsheet formats the app reads and writes: their names, file extensions and content types. */
public final class SpreadsheetFiles {

    private SpreadsheetFiles() {
    }

    /** Reads "csv" or "xlsx" in any case, as sent in a query parameter. */
    public static ImportFormat parseFormat(String text) {
        if (text != null) {
            switch (text.strip().toLowerCase(Locale.ROOT)) {
                case "csv" -> {
                    return ImportFormat.CSV;
                }
                case "xlsx" -> {
                    return ImportFormat.XLSX;
                }
                default -> {
                }
            }
        }
        throw new BadRequestException("Format must be csv or xlsx");
    }

    public static String extension(ImportFormat format) {
        return format == ImportFormat.CSV ? "csv" : "xlsx";
    }

    public static String contentType(ImportFormat format) {
        return format == ImportFormat.CSV
                ? "text/csv; charset=UTF-8"
                : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    }
}
