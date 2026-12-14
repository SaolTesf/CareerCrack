package com.careercrack.careercrack.services;

import com.careercrack.careercrack.exceptions.BadRequestException;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Works out which column of the file is which field. Shared by the CSV and Excel readers. */
final class ImportHeaders {

    private ImportHeaders() {
    }

    /** column position -> field, plus the headers that were not recognised */
    record Mapping(Map<Integer, ImportColumn> columns, List<String> ignored) {
    }

    static Mapping map(List<String> headers) {
        Map<Integer, ImportColumn> columns = new LinkedHashMap<>();
        Set<ImportColumn> found = EnumSet.noneOf(ImportColumn.class);
        List<String> ignored = new ArrayList<>();
        for (int i = 0; i < headers.size(); i++) {
            String header = headers.get(i) == null ? "" : headers.get(i).strip();
            if (header.isEmpty()) {
                continue;
            }
            ImportColumn column = ImportColumn.fromHeader(header).orElse(null);
            // the first column with a given meaning wins; a repeat is ignored
            if (column == null || !found.add(column)) {
                ignored.add(header);
            } else {
                columns.put(i, column);
            }
        }
        List<String> missing = new ArrayList<>();
        for (ImportColumn column : ImportColumn.values()) {
            if (column.required() && !found.contains(column)) {
                missing.add(column.label());
            }
        }
        if (!missing.isEmpty()) {
            throw new BadRequestException("Missing required column(s): " + String.join(", ", missing)
                    + ". Download the template to see the expected columns.");
        }
        return new Mapping(columns, ignored);
    }
}
