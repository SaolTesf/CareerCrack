package com.careercrack.careercrack.transfer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.transfer.dto.ApplicationImportRow;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Random;
import java.util.function.Consumer;
import java.util.function.UnaryOperator;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;
import org.apache.commons.compress.archivers.zip.ZipArchiveEntry;
import org.apache.commons.compress.archivers.zip.ZipArchiveOutputStream;
import org.apache.commons.compress.archivers.zip.ZipMethod;
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorOutputStream;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FormulaError;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.streaming.SXSSFWorkbook;
import org.apache.poi.xssf.usermodel.XSSFRichTextString;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

/** How an ordinary Excel file is read. */
class XlsxImportReaderTest {

    private final XlsxImportReader reader = new XlsxImportReader();

    // ---- helpers ----

    static byte[] file(Workbook workbook, Consumer<Sheet> content) throws IOException {
        try (workbook;
                ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            content.accept(workbook.createSheet("Applications"));
            workbook.write(out);
            return out.toByteArray();
        }
    }

    static byte[] file(Consumer<Sheet> content) throws IOException {
        return file(new XSSFWorkbook(), content);
    }

    // a String, Number, Boolean, LocalDate or null per cell
    static Row row(Sheet sheet, int index, Object... values) {
        Row row = sheet.createRow(index);
        for (int c = 0; c < values.length; c++) {
            Object value = values[c];
            if (value == null) {
                continue;
            }
            Cell cell = row.createCell(c);
            switch (value) {
                case Number number -> cell.setCellValue(number.doubleValue());
                case Boolean bool -> cell.setCellValue(bool);
                case LocalDate date -> {
                    cell.setCellValue(date);
                    cell.setCellStyle(format(sheet.getWorkbook(), "yyyy-mm-dd"));
                }
                default -> cell.setCellValue(value.toString());
            }
        }
        return row;
    }

    private static CellStyle format(Workbook workbook, String pattern) {
        CellStyle style = workbook.createCellStyle();
        style.setDataFormat(workbook.createDataFormat().getFormat(pattern));
        return style;
    }

    private ParsedImport read(byte[] bytes) throws IOException {
        return reader.read(new ByteArrayInputStream(bytes), 1000);
    }

    private List<ApplicationImportRow> rows(byte[] bytes) throws IOException {
        return read(bytes).rows();
    }

    // ---- values ----

    @Test
    void readsTextAndKeepsNumbersPlain() throws IOException {
        byte[] bytes = file(sheet -> {
            row(sheet, 0, "Company", "Role title", "Salary min", "Salary max", "Notes");
            row(sheet, 1, "  Acme  ", "Engineer", 120000, 15_000_000, "Line one\nLine two");
            row(sheet, 2, "Globex", "Analyst", 55.5, 0.1, "   ");
        });

        List<ApplicationImportRow> rows = rows(bytes);

        assertThat(rows).extracting(ApplicationImportRow::getRowNumber).containsExactly(2, 3);
        assertThat(rows).extracting(ApplicationImportRow::getCompanyName).containsExactly("Acme", "Globex");
        assertThat(rows).extracting(ApplicationImportRow::getSalaryMin).containsExactly("120000", "55.5");
        assertThat(rows).extracting(ApplicationImportRow::getSalaryMax).containsExactly("15000000", "0.1");
        assertThat(rows).extracting(ApplicationImportRow::getNotes).containsExactly("Line one\nLine two", null);
    }

    @Test
    void readsDateCellsAsIsoDatesWhateverTheirFormat() throws IOException {
        byte[] bytes = file(sheet -> {
            row(sheet, 0, "Company", "Role title", "Applied date", "Posting date", "Notes");
            Row row = row(sheet, 1, "Acme", "Engineer", LocalDate.of(2026, 3, 9));
            Cell builtIn = row.createCell(3);
            builtIn.setCellValue(LocalDateTime.of(2026, 2, 28, 18, 45));
            CellStyle style = sheet.getWorkbook().createCellStyle();
            style.setDataFormat((short) 22); // the built-in "m/d/yy h:mm"
            builtIn.setCellStyle(style);
            // a number with a format that is not a date stays a number
            Cell money = row.createCell(4);
            money.setCellValue(46090);
            money.setCellStyle(format(sheet.getWorkbook(), "#,##0.00"));
        });

        ApplicationImportRow row = rows(bytes).getFirst();

        assertThat(row.getAppliedDate()).isEqualTo("2026-03-09");
        assertThat(row.getPostingDate()).isEqualTo("2026-02-28");
        assertThat(row.getNotes()).isEqualTo("46090");
    }

    @Test
    void aNumberTooLargeToBeADateStaysANumber() throws IOException {
        byte[] bytes = file(sheet -> {
            row(sheet, 0, "Company", "Role title", "Applied date");
            Cell cell = row(sheet, 1, "Acme", "Engineer").createCell(2);
            cell.setCellValue(3_000_000); // past the year 9999
            cell.setCellStyle(format(sheet.getWorkbook(), "yyyy-mm-dd"));
        });

        assertThat(rows(bytes).getFirst().getAppliedDate()).isEqualTo("3000000");
    }

    @Test
    void readsDatesFromAWorkbookThatCountsFrom1904() throws IOException {
        XSSFWorkbook workbook = new XSSFWorkbook();
        workbook.getCTWorkbook().getWorkbookPr().setDate1904(true);
        byte[] bytes = file(workbook, sheet -> {
            row(sheet, 0, "Company", "Role title", "Applied date");
            row(sheet, 1, "Acme", "Engineer", LocalDate.of(2026, 3, 9));
        });

        assertThat(rows(bytes).getFirst().getAppliedDate()).isEqualTo("2026-03-09");
    }

    @Test
    void keepsCountingFrom1904WhenALaterElementHasTheSameName() throws IOException {
        XSSFWorkbook workbook = new XSSFWorkbook();
        workbook.getCTWorkbook().getWorkbookPr().setDate1904(true);
        byte[] plain = file(workbook, sheet -> {
            row(sheet, 0, "Company", "Role title", "Applied date");
            row(sheet, 1, "Acme", "Engineer", LocalDate.of(2026, 3, 9));
        });
        // current versions of Excel add this near the end of every workbook
        byte[] bytes = withPart(
                plain,
                "xl/workbook.xml",
                xml -> xml.replace(
                        "</workbook>",
                        "<extLst><ext uri=\"{140A7094-0E35-4892-8432-C4D2E57EDEB5}\" "
                                + "xmlns:x15=\"http://schemas.microsoft.com/office/spreadsheetml/2010/11/main\">"
                                + "<x15:workbookPr chartTrackingRefBase=\"1\"/></ext></extLst></workbook>"));

        assertThat(rows(bytes).getFirst().getAppliedDate()).isEqualTo("2026-03-09");
    }

    @Test
    void readsPartNamesTheWayOlderToolsWriteThem() throws IOException {
        byte[] plain = file(sheet -> {
            row(sheet, 0, "Company", "Role title");
            row(sheet, 1, "Acme", "Engineer");
        });
        byte[] link = withPart(
                plain,
                "xl/_rels/workbook.xml.rels",
                xml -> xml.replace("worksheets/sheet1.xml", "worksheets\\sheet1.xml"));
        // a slash in front, and a backslash after the first folder
        byte[] bytes = renamed(link, name -> "/" + name.replaceFirst("/", "\\\\"));

        assertThat(rows(bytes)).hasSize(1);
    }

    private static byte[] renamed(byte[] workbook, UnaryOperator<String> newName) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(workbook));
                ZipOutputStream zip = new ZipOutputStream(out)) {
            for (ZipEntry entry = in.getNextEntry(); entry != null; entry = in.getNextEntry()) {
                zip.putNextEntry(new ZipEntry(newName.apply(entry.getName())));
                in.transferTo(zip);
            }
        }
        return out.toByteArray();
    }

    @Test
    void readsBooleansErrorsAndRichText() throws IOException {
        byte[] bytes = file(sheet -> {
            row(sheet, 0, "Company", "Role title", "Work mode", "Source", "Notes");
            Row row = row(sheet, 1, null, "Engineer", true, null, false);
            XSSFRichTextString rich = new XSSFRichTextString("Acme ");
            rich.append("Corp", ((XSSFWorkbook) sheet.getWorkbook()).createFont());
            row.createCell(0).setCellValue(rich);
            row.createCell(3).setCellErrorValue(FormulaError.DIV0.getCode());
        });

        ApplicationImportRow row = rows(bytes).getFirst();

        assertThat(row.getCompanyName()).isEqualTo("Acme Corp");
        assertThat(row.getWorkMode()).isEqualTo("true");
        assertThat(row.getSource()).isNull();
        assertThat(row.getNotes()).isEqualTo("false");
    }

    @Test
    void readsTheStoredResultOfAFormulaAndNeverRunsIt() throws IOException {
        byte[] bytes = file(sheet -> {
            row(sheet, 0, "Company", "Role title", "Salary min", "Source", "Notes");
            Row row = row(sheet, 1, null, "Engineer");
            row.createCell(0).setCellFormula("CONCATENATE(\"Ac\",\"me\")");
            row.createCell(2).setCellFormula("60000*2");
            row.createCell(3).setCellFormula("1/0");
            sheet.getWorkbook().getCreationHelper().createFormulaEvaluator().evaluateAll();
            // written after the evaluation, so this one has no stored result
            row.createCell(4).setCellFormula("40+2");
        });

        ApplicationImportRow row = rows(bytes).getFirst();

        assertThat(row.getCompanyName()).isEqualTo("Acme");
        assertThat(row.getSalaryMin()).isEqualTo("120000");
        assertThat(row.getSource()).isNull();
        assertThat(row.getNotes()).isEqualTo("0");
    }

    @Test
    void readsInlineStrings() throws IOException {
        // the streaming writer puts text inside the cell instead of in the shared table
        byte[] bytes = file(new SXSSFWorkbook(), sheet -> {
            row(sheet, 0, "Company", "Role title");
            row(sheet, 1, "Acme", "Engineer");
        });

        assertThat(rows(bytes).getFirst().getCompanyName()).isEqualTo("Acme");
        assertThat(rows(bytes).getFirst().getRoleTitle()).isEqualTo("Engineer");
    }

    @Test
    void leavesPhoneticGuidesOutAndDecodesEscapedCharacters() throws IOException {
        XSSFWorkbook workbook = new XSSFWorkbook();
        byte[] bytes = file(workbook, sheet -> {
            row(sheet, 0, "Company", "Role title", "Notes");
            row(sheet, 1, null, "Engineer", "first_x000D_second");
            // Japanese versions of Excel store how a name is pronounced next to it
            XSSFRichTextString company = new XSSFRichTextString("東京");
            var phonetic = company.getCTRst().addNewRPh();
            phonetic.setSb(0);
            phonetic.setEb(2);
            phonetic.setT("トウキョウ");
            sheet.getRow(1).createCell(0).setCellValue(company);
        });

        ApplicationImportRow row = rows(bytes).getFirst();

        assertThat(row.getCompanyName()).isEqualTo("東京");
        assertThat(row.getNotes()).isEqualTo("first\rsecond");
    }

    @Test
    void takesTheProtectingQuoteOffTextThatLooksLikeAFormula() throws IOException {
        byte[] bytes = file(sheet -> {
            row(sheet, 0, "Company", "Role title");
            row(sheet, 1, "'=Acme", "'quoted'");
        });

        assertThat(rows(bytes).getFirst().getCompanyName()).isEqualTo("=Acme");
        assertThat(rows(bytes).getFirst().getRoleTitle()).isEqualTo("'quoted'");
    }

    @Test
    void readsTheAppsOwnTemplate() throws IOException {
        byte[] template = new ApplicationExportService(null, null).template(ImportFormat.XLSX);

        ParsedImport parsed = read(template);

        assertThat(parsed.rows()).hasSize(1);
        assertThat(parsed.ignoredColumns()).isEmpty();
        assertThat(parsed.rows().getFirst().getCompanyName()).isNotBlank();
        assertThat(parsed.rows().getFirst().getRoleTitle()).isNotBlank();
    }

    // ---- shape of the sheet ----

    @Test
    void skipsBlankRowsButKeepsTheRowNumbersExcelShows() throws IOException {
        byte[] bytes = file(sheet -> {
            // the headers do not have to be on the first line
            row(sheet, 2, "Company", "Role title", "Colour");
            row(sheet, 4, "Acme", "Engineer");
            row(sheet, 5);
            // only an unknown column is filled, so there is nothing to import
            row(sheet, 6, null, null, "blue");
            row(sheet, 100, "Globex", "Analyst");
        });

        ParsedImport parsed = read(bytes);

        assertThat(parsed.rows()).extracting(ApplicationImportRow::getRowNumber).containsExactly(5, 101);
        assertThat(parsed.ignoredColumns()).containsExactly("Colour");
    }

    @Test
    void readsOnlyTheFirstSheet() throws IOException {
        byte[] bytes = file(sheet -> {
            row(sheet, 0, "Company", "Role title");
            row(sheet, 1, "Acme", "Engineer");
            Sheet other = sheet.getWorkbook().createSheet("Other");
            row(other, 0, "Company", "Role title");
            row(other, 1, "Globex", "Analyst");
        });

        assertThat(rows(bytes)).extracting(ApplicationImportRow::getCompanyName).containsExactly("Acme");
    }

    @Test
    void acceptsExactlyTheRowLimitAndRefusesOneMore() throws IOException {
        byte[] bytes = file(sheet -> {
            row(sheet, 0, "Company", "Role title");
            row(sheet, 1, "A", "Engineer");
            row(sheet, 2);
            row(sheet, 3, "B", "Engineer");
        });

        assertThat(reader.read(new ByteArrayInputStream(bytes), 2).rows()).hasSize(2);
        assertThatThrownBy(() -> reader.read(new ByteArrayInputStream(bytes), 1))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("The file has more than 1 rows. Split it into smaller files.");
    }

    @Test
    void refusesAnEmptySheet() throws IOException {
        byte[] bytes = file(sheet -> {});

        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("The file is empty");
    }

    @Test
    void refusesASheetWithoutTheRequiredColumns() throws IOException {
        byte[] bytes = file(sheet -> row(sheet, 0, "Company", "Colour"));

        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("Missing required column(s): Role title");
    }

    @Test
    void refusesAFileThatIsNotAWorkbook() {
        byte[] notExcel = "Company,Role title\nAcme,Engineer\n".getBytes();

        assertThatThrownBy(() -> read(notExcel))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("The Excel file could not be read");
    }

    // ---- files made to exhaust the server ----

    @Test
    void aSmallFileThatUnpacksToAHugeSheetIsRefused() throws IOException {
        // mostly one letter, with just enough variety to get past the library's own check for zip bombs
        Random random = new Random(1);
        StringBuilder text = new StringBuilder();
        while (text.length() < 25_000_000) {
            text.append(Long.toHexString(random.nextLong())).append("A".repeat(200));
        }
        byte[] bytes = withSheet(HEADER + "<row r=\"2\">" + inline("A2", "Acme") + inline("B2", text) + "</row>");

        assertThat(bytes.length).isLessThan(2_000_000);
        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessage(TOO_LARGE);
    }

    @Test
    void textSharedByManyCellsCannotFillTheMemory() throws IOException {
        String longest = "x".repeat(32_767);
        byte[] bytes = file(sheet -> {
            row(sheet, 0, "Company", "Role title");
            for (int r = 1; r <= 1000; r++) {
                row(sheet, r, "Acme", longest);
            }
        });

        assertThat(bytes.length).isLessThan(100_000);
        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessage(TOO_LARGE);
    }

    @Test
    void stopsReadingAtTheRowLimit() throws IOException {
        StringBuilder rows = new StringBuilder(HEADER);
        for (int r = 2; r <= 4; r++) {
            rows.append("<row r=\"")
                    .append(r)
                    .append("\">")
                    .append(inline("A" + r, "Acme"))
                    .append("</row>");
        }
        // anything after the limit is not looked at, not even to see whether it is well formed
        byte[] bytes = withSheet(rows + "<broken");

        assertThatThrownBy(() -> reader.read(new ByteArrayInputStream(bytes), 2))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("The file has more than 2 rows. Split it into smaller files.");
    }

    @Test
    void aSheetThatDeclaresItsOwnEntitiesIsRefused() throws IOException {
        byte[] bytes =
                withXml("<?xml version=\"1.0\"?><!DOCTYPE worksheet [<!ENTITY secret SYSTEM \"file:///etc/hosts\">]>"
                        + "<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData>"
                        + HEADER + "<row r=\"2\">" + inline("A2", "&secret;") + inline("B2", "Engineer") + "</row>"
                        + "</sheetData></worksheet>");

        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("The Excel file could not be read");
    }

    @Test
    void aSharedTextInsideAnotherIsRefused() throws IOException {
        // every closing tag would keep one more copy of the text, so a tiny file could hold gigabytes
        byte[] bytes = withPart(
                "xl/sharedStrings.xml",
                "<sst xmlns=\"" + MAIN + "\">" + "<si>".repeat(3) + "<t>Company</t>" + "</si>".repeat(3)
                        + "<si><t>Role title</t></si></sst>");

        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("The Excel file could not be read");
    }

    @Test
    void aFileOfEndlesslyDifferentNamesIsRefused() throws IOException {
        // the parser remembers each new name, and millions of them do not fit in memory
        StringBuilder names = new StringBuilder(HEADER);
        for (int i = 0; i < 5_000; i++) {
            names.append("<e").append(i).append("/>");
        }
        byte[] bytes = withSheet(names.toString());

        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("The Excel file could not be read");
    }

    @Test
    void checkingALongNumberFormatForEveryStyleTakesNoTime() throws IOException {
        byte[] bytes = withPart(
                "xl/styles.xml",
                "<styleSheet xmlns=\"" + MAIN + "\"><numFmts>"
                        + "<numFmt numFmtId=\"164\" formatCode=\"" + "0".repeat(1_000_000) + "\"/></numFmts><cellXfs>"
                        + "<xf numFmtId=\"164\"/>".repeat(10_000) + "</cellXfs></styleSheet>");

        // half a minute or more when each style checks the whole text again
        assertTimeoutPreemptively(
                Duration.ofSeconds(10), () -> assertThat(read(bytes).rows()).isEmpty());
    }

    @Test
    void aLinkToAPartWithAnEndlessNameIsRefused() throws IOException {
        // working out where such a link leads takes hours when it is a few million characters long
        byte[] bytes = withPart(
                file(sheet -> row(sheet, 0, "Company", "Role title")),
                "xl/_rels/workbook.xml.rels",
                rels -> rels.replace(
                        "worksheets/sheet1.xml", "a/".repeat(2_000) + "../".repeat(2_000) + "worksheets/sheet1.xml"));

        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("The Excel file could not be read");
    }

    // every sheet and picture counts, so the advice is not only about the rows
    private static final String TOO_LARGE = "The Excel file is too large when unpacked. "
            + "Remove pictures and sheets you do not need, or split it into smaller files.";

    @Test
    void aRowInsideARowOrACellInsideACellIsRefused() throws IOException {
        // every closing tag would read the same cells again and keep another copy of their text
        byte[] rows = withSheet(HEADER + "<row r=\"2\">".repeat(3) + inline("A2", "Acme") + "</row>".repeat(3));
        byte[] cells = withSheet(HEADER + "<row r=\"2\"><c r=\"C2\">" + inline("A2", "Acme") + "</c></row>");

        for (byte[] bytes : List.of(rows, cells)) {
            assertThatThrownBy(() -> read(bytes))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessageStartingWith("The Excel file could not be read");
        }
    }

    @Test
    void aFileWithMoreLinksThanAnyWorkbookHasIsRefused() throws IOException {
        // each link is kept with the folder it sits in, so very many of them take many times the room the file does
        byte[] bytes = withPart(
                file(sheet -> row(sheet, 0, "Company", "Role title")),
                "xl/_rels/workbook.xml.rels",
                links -> links.replace(
                        "</Relationships>",
                        "<Relationship Id=\"x\" Type=\"t\" Target=\"y\"/>".repeat(10_001) + "</Relationships>"));

        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("The Excel file could not be read");
    }

    @Test
    void aFileWithMoreNumberFormatsThanExcelAllowsIsRefused() throws IOException {
        // each one in use has to be looked through to see whether it shows dates, which adds up to many seconds
        StringBuilder formats = new StringBuilder();
        for (int id = 1_000; id <= 2_000; id++) {
            formats.append("<numFmt numFmtId=\"").append(id).append("\" formatCode=\"0\"/>");
        }
        byte[] bytes = withPart(
                "xl/styles.xml", "<styleSheet xmlns=\"" + MAIN + "\"><numFmts>" + formats + "</numFmts></styleSheet>");

        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("The Excel file could not be read");
    }

    @Test
    void partsPackedInAWayExcelDoesNotUseAreRefused() throws IOException {
        // some of the old ways keep a processor busy for a long time and give nothing out, so no size limit sees it
        byte[] plain = file(sheet -> row(sheet, 0, "Company", "Role title"));
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(plain));
                ZipArchiveOutputStream zip = new ZipArchiveOutputStream(out)) {
            for (ZipEntry entry = in.getNextEntry(); entry != null; entry = in.getNextEntry()) {
                byte[] content = in.readAllBytes();
                ByteArrayOutputStream packed = new ByteArrayOutputStream();
                try (BZip2CompressorOutputStream bzip2 = new BZip2CompressorOutputStream(packed)) {
                    bzip2.write(content);
                }
                CRC32 checksum = new CRC32();
                checksum.update(content);
                ZipArchiveEntry part = new ZipArchiveEntry(entry.getName());
                part.setMethod(ZipMethod.BZIP2.getCode());
                part.setSize(content.length);
                part.setCompressedSize(packed.size());
                part.setCrc(checksum.getValue());
                zip.addRawArchiveEntry(part, new ByteArrayInputStream(packed.toByteArray()));
            }
        }

        assertThatThrownBy(() -> read(out.toByteArray()))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("The Excel file could not be read");
    }

    @Test
    void hundredsOfNamespacesAtOnceAreRefused() throws IOException {
        // some versions of the parser search every namespace in scope for every element
        StringBuilder outer = new StringBuilder("<a");
        StringBuilder inner = new StringBuilder("<a");
        for (int i = 0; i < 150; i++) {
            outer.append(" xmlns:p").append(i).append("=\"u\"");
            inner.append(" xmlns:q").append(i).append("=\"u\"");
        }
        byte[] bytes = withSheet(HEADER + outer + ">" + inner + "/></a>");

        assertThatThrownBy(() -> read(bytes))
                .isInstanceOf(BadRequestException.class)
                .hasMessageStartingWith("The Excel file could not be read");
    }

    private static final String MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

    private static final String HEADER =
            "<row r=\"1\">" + inline("A1", "Company") + inline("B1", "Role title") + "</row>";

    private static String inline(String cell, CharSequence text) {
        return "<c r=\"" + cell + "\" t=\"inlineStr\"><is><t>" + text + "</t></is></c>";
    }

    private static byte[] withSheet(String rows) throws IOException {
        return withXml("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData>"
                + rows + "</sheetData></worksheet>");
    }

    // a real workbook whose first sheet is replaced by the given XML, which no spreadsheet program would write
    private static byte[] withXml(String sheetXml) throws IOException {
        return withPart("xl/worksheets/sheet1.xml", sheetXml);
    }

    private static byte[] withPart(String part, String xml) throws IOException {
        return withPart(file(sheet -> row(sheet, 0, "Company", "Role title")), part, original -> xml);
    }

    private static byte[] withPart(byte[] workbook, String part, UnaryOperator<String> change) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        boolean found = false;
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(workbook));
                ZipOutputStream zip = new ZipOutputStream(out)) {
            for (ZipEntry entry = in.getNextEntry(); entry != null; entry = in.getNextEntry()) {
                zip.putNextEntry(new ZipEntry(entry.getName()));
                if (entry.getName().equals(part)) {
                    found = true;
                    zip.write(change.apply(new String(in.readAllBytes(), StandardCharsets.UTF_8))
                            .getBytes(StandardCharsets.UTF_8));
                } else {
                    in.transferTo(zip);
                }
            }
        }
        assertThat(found).as("the workbook has the part %s", part).isTrue();
        return out.toByteArray();
    }
}
