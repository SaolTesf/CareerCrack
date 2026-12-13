package com.careercrack.careercrack.services;

import com.careercrack.careercrack.dtos.ApplicationImportRow;
import com.careercrack.careercrack.exceptions.BadRequestException;
import com.careercrack.careercrack.utils.SpreadsheetText;
import com.careercrack.careercrack.utils.Text;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/**
 * Reads a CSV file in UTF-8. Excel's "CSV UTF-8" starts with a byte order mark, which is skipped, and some
 * Excel installations write semicolons or tabs instead of commas, which are detected from the header line.
 */
@Component
public class CsvImportReader implements ImportReader {

    private static final int FIRST_LINE_LIMIT = 8000;

    @Override
    public ParsedImport read(InputStream in, int maxRows) throws IOException {
        BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
        reader.mark(1);
        if (reader.read() != 0xFEFF) {
            reader.reset();
        }
        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setDelimiter(detectDelimiter(reader))
                .setIgnoreEmptyLines(true)
                .setIgnoreSurroundingSpaces(true)
                .build();

        try (CSVParser parser = format.parse(reader)) {
            Iterator<CSVRecord> records = parser.iterator();
            if (!records.hasNext()) {
                throw new BadRequestException("The file is empty");
            }
            CSVRecord header = records.next();
            List<String> headers = new ArrayList<>();
            for (int i = 0; i < header.size(); i++) {
                headers.add(header.get(i));
            }
            ImportHeaders.Mapping mapping = ImportHeaders.map(headers);

            List<ApplicationImportRow> rows = new ArrayList<>();
            while (records.hasNext()) {
                CSVRecord record = records.next();
                ApplicationImportRow row = new ApplicationImportRow();
                row.setRowNumber((int) record.getRecordNumber());
                boolean hasData = false;
                for (Map.Entry<Integer, ImportColumn> entry : mapping.columns().entrySet()) {
                    String value = entry.getKey() < record.size() ? record.get(entry.getKey()) : null;
                    value = SpreadsheetText.restore(Text.trimToNull(value));
                    hasData = hasData || value != null;
                    entry.getValue().apply(row, value);
                }
                if (!hasData) {
                    continue;
                }
                if (rows.size() >= maxRows) {
                    throw new BadRequestException("The file has more than " + maxRows + " rows. Split it into smaller files.");
                }
                rows.add(row);
            }
            return new ParsedImport(rows, mapping.ignored());
        } catch (UncheckedIOException | IllegalStateException e) {
            throw new BadRequestException("The CSV file could not be read. It may be damaged or not a CSV file.");
        }
    }

    // looks at the first line only: whichever of comma, semicolon and tab is there most is the separator
    private static char detectDelimiter(BufferedReader reader) throws IOException {
        reader.mark(FIRST_LINE_LIMIT + 1);
        StringBuilder firstLine = new StringBuilder();
        int next = reader.read();
        while (next != -1 && next != '\n' && firstLine.length() < FIRST_LINE_LIMIT) {
            firstLine.append((char) next);
            next = reader.read();
        }
        reader.reset();
        long commas = firstLine.chars().filter(c -> c == ',').count();
        long semicolons = firstLine.chars().filter(c -> c == ';').count();
        long tabs = firstLine.chars().filter(c -> c == '\t').count();
        if (tabs > commas && tabs > semicolons) {
            return '\t';
        }
        return semicolons > commas ? ';' : ',';
    }
}
