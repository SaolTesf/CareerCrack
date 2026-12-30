package com.careercrack.careercrack.transfer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.transfer.dto.ApplicationImportRow;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;

class CsvImportReaderTest {

    private final CsvImportReader reader = new CsvImportReader();

    private ParsedImport read(String content) throws IOException {
        return reader.read(new ByteArrayInputStream(content.getBytes(StandardCharsets.UTF_8)), 1000);
    }

    @Test
    void readsQuotedFieldsSemicolonsAndTheByteOrderMark() throws IOException {
        ParsedImport parsed = read(
                "\uFEFFCompany;Role title;Notes;Colour\n\"Acme; Inc\";Engineer;\"two\nlines, and commas\";red\n\n;;;blue\n");

        List<ApplicationImportRow> rows = parsed.rows();
        assertThat(rows).extracting(ApplicationImportRow::getCompanyName).containsExactly("Acme; Inc");
        assertThat(rows).extracting(ApplicationImportRow::getNotes).containsExactly("two\nlines, and commas");
        assertThat(parsed.ignoredColumns()).containsExactly("Colour");
    }

    @Test
    void acceptsAsManyColumnsAndCommasAsARealFileHas() throws IOException {
        String row = "Acme,Engineer" + ",x".repeat(50) + ",\"" + "a, ".repeat(300) + "\"\n";

        assertThat(read("Company,Role title\n" + row.repeat(1000)).rows()).hasSize(1000);
    }

    @Test
    void aFileThatIsLittleButSeparatorsIsRefused() {
        String header = "Company,Role title" + ",".repeat(10_000_000);

        assertThatThrownBy(() -> read(header))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("The file has too many columns. Remove the ones you do not need.");
    }
}
