package com.careercrack.careercrack.services;

import com.careercrack.careercrack.application.JobApplication;
import com.careercrack.careercrack.application.JobApplicationRepository;
import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.StorageException;
import com.careercrack.careercrack.enums.ImportFormat;
import com.careercrack.careercrack.utils.SpreadsheetText;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStreamWriter;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVPrinter;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes the user's applications as CSV or Excel, in the same columns the import reads, so an export can be imported again.
 * Text that a spreadsheet would run as a formula is neutralised (see SpreadsheetText).
 */
@Service
public class ApplicationExportService {

    private static final List<ImportColumn> COLUMNS = List.of(ImportColumn.values());

    private final JobApplicationRepository applicationRepository;
    private final CurrentUserService currentUserService;

    public ApplicationExportService(
            JobApplicationRepository applicationRepository, CurrentUserService currentUserService) {
        this.applicationRepository = applicationRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public byte[] export(ImportFormat format) {
        List<JobApplication> applications =
                applicationRepository.findAllByUser_Id(currentUserService.getCurrentUserId(), Sort.by("id"));
        List<List<Object>> table = new ArrayList<>();
        table.add(header());
        for (JobApplication application : applications) {
            List<Object> cells = new ArrayList<>();
            for (ImportColumn column : COLUMNS) {
                cells.add(cell(application, column));
            }
            table.add(cells);
        }
        return write(table, format);
    }

    /** A file with the right headers and one example row to copy from. It touches no data, so it needs no transaction. */
    public byte[] template(ImportFormat format) {
        List<List<Object>> table = new ArrayList<>();
        table.add(header());
        table.add(List.of(
                "Example Corp",
                "Backend Engineer",
                "Applied",
                new BigDecimal("120000"),
                new BigDecimal("150000"),
                "USD",
                "Yearly",
                "Austin, TX",
                "Hybrid",
                "https://example.com/jobs/123",
                "2026-10-01",
                "2026-10-05",
                "LinkedIn",
                "Example row: delete it before importing"));
        return write(table, format);
    }

    // ---- building the table ----

    private static List<Object> header() {
        List<Object> labels = new ArrayList<>();
        for (ImportColumn column : COLUMNS) {
            labels.add(column.label());
        }
        return labels;
    }

    private static Object cell(JobApplication application, ImportColumn column) {
        return switch (column) {
            case COMPANY -> text(application.getCompany().getName());
            case ROLE -> text(application.getRoleTitle());
            case STATUS -> application.getStatus().name();
            case SALARY_MIN -> application.getSalaryMin();
            case SALARY_MAX -> application.getSalaryMax();
            case CURRENCY -> application.getSalaryCurrency();
            case SALARY_PERIOD ->
                application.getSalaryPeriod() == null
                        ? ""
                        : application.getSalaryPeriod().name();
            case LOCATION -> text(application.getLocation());
            case WORK_MODE ->
                application.getWorkMode() == null
                        ? ""
                        : application.getWorkMode().name();
            case JOB_URL -> text(application.getJobUrl());
            case POSTING_DATE ->
                application.getPostingDate() == null
                        ? ""
                        : application.getPostingDate().toString();
            case APPLIED_DATE ->
                application.getAppliedDate() == null
                        ? ""
                        : application.getAppliedDate().toString();
            case SOURCE -> text(application.getSource());
            case NOTES -> text(application.getNotes());
        };
    }

    private static String text(String value) {
        return value == null ? "" : SpreadsheetText.neutralize(value);
    }

    // ---- writing the file ----

    private static byte[] write(List<List<Object>> table, ImportFormat format) {
        return format == ImportFormat.CSV ? csv(table) : xlsx(table);
    }

    private static byte[] csv(List<List<Object>> table) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        // the UTF-8 byte order mark makes Excel read accents and other non-English letters correctly
        out.writeBytes(new byte[] {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF});
        try (CSVPrinter printer =
                new CSVPrinter(new OutputStreamWriter(out, StandardCharsets.UTF_8), CSVFormat.DEFAULT)) {
            for (List<Object> row : table) {
                List<String> values = new ArrayList<>();
                for (Object value : row) {
                    values.add(
                            value == null
                                    ? ""
                                    : value instanceof BigDecimal number ? number.toPlainString() : value.toString());
                }
                printer.printRecord(values);
            }
        } catch (IOException e) {
            throw new StorageException("Could not create the file", e);
        }
        return out.toByteArray();
    }

    private static byte[] xlsx(List<List<Object>> table) {
        try (XSSFWorkbook workbook = new XSSFWorkbook();
                ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Applications");
            CellStyle bold = workbook.createCellStyle();
            Font font = workbook.createFont();
            font.setBold(true);
            bold.setFont(font);
            for (int r = 0; r < table.size(); r++) {
                Row row = sheet.createRow(r);
                List<Object> values = table.get(r);
                for (int c = 0; c < values.size(); c++) {
                    Object value = values.get(c);
                    if (value == null) {
                        continue;
                    }
                    Cell cell = row.createCell(c);
                    if (value instanceof BigDecimal number) {
                        cell.setCellValue(number.doubleValue());
                    } else {
                        cell.setCellValue(value.toString());
                    }
                    if (r == 0) {
                        cell.setCellStyle(bold);
                    }
                }
            }
            for (int c = 0; c < COLUMNS.size(); c++) {
                sheet.setColumnWidth(c, 22 * 256);
            }
            sheet.createFreezePane(0, 1);
            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new StorageException("Could not create the file", e);
        }
    }
}
