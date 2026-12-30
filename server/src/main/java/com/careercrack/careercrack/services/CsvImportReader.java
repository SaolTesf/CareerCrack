package com.careercrack.careercrack.services;

import com.careercrack.careercrack.dtos.ApplicationImportRow;
import com.careercrack.careercrack.exceptions.BadRequestException;
import com.careercrack.careercrack.utils.SpreadsheetText;
import com.careercrack.careercrack.utils.Text;
import java.io.BufferedReader;
import java.io.FilterReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.stereotype.Component;

/**
 * Reads a CSV file in UTF-8. Excel's "CSV UTF-8" starts with a byte order mark, which is skipped, and some
 * Excel installations write semicolons or tabs instead of commas, which are detected from the header line.
 */
@Component
public class CsvImportReader implements ImportReader {

    private static final int FIRST_LINE_LIMIT = 8000;
    // a file that is little else than separators would become millions of values in memory
    private static final int MAX_SEPARATORS = 1_000_000;

    @Override
    public ParsedImport read(InputStream in, int maxRows) throws IOException {
        BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
        reader.mark(1);
        if (reader.read() != 0xFEFF) {
            reader.reset();
        }
        char delimiter = detectDelimiter(reader);
        CSVFormat format = CSVFormat.DEFAULT
                .builder()
                .setDelimiter(delimiter)
                .setIgnoreEmptyLines(true)
                .setIgnoreSurroundingSpaces(true)
                .build();

        try (CSVParser parser = format.parse(limitSeparators(reader, delimiter))) {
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
                    throw new BadRequestException(
                            "The file has more than " + maxRows + " rows. Split it into smaller files.");
                }
                rows.add(row);
            }
            return new ParsedImport(rows, mapping.ignored());
        } catch (UncheckedIOException | IllegalStateException e) {
            throw new BadRequestException("The CSV file could not be read. It may be damaged or not a CSV file.");
        }
    }

    private static Reader limitSeparators(Reader reader, char separator) {
        return new FilterReader(reader) {
            private int separators;

            @Override
            public int read() throws IOException {
                int next = super.read();
                if (next == separator) {
                    count(1);
                }
                return next;
            }

            @Override
            public int read(char[] buffer, int offset, int length) throws IOException {
                int read = super.read(buffer, offset, length);
                int found = 0;
                for (int i = offset; i < offset + read; i++) {
                    if (buffer[i] == separator) {
                        found++;
                    }
                }
                count(found);
                return read;
            }

            private void count(int found) {
                separators += found;
                if (separators > MAX_SEPARATORS) {
                    throw new BadRequestException("The file has too many columns. Remove the ones you do not need.");
                }
            }
        };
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
