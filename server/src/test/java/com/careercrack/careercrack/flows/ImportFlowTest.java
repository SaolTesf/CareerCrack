package com.careercrack.careercrack.flows;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

/** CSV and Excel imports, rows with errors, skipped duplicates and undo. */
class ImportFlowTest extends FlowTest {

    // two good rows, one without a role, one with a stage that does not exist, and a column nobody knows
    private static final String CSV = """
            Company,Role title,Status,Salary min,Salary max,Applied date,Favourite colour
            Acme,Backend Engineer,Applied,"$120,000",150k,11/20/2026,blue
            Globex,Platform Engineer,,,,,
            Initech,,Applied,,,,
            Hooli,SRE,Hired,,,,
            """;

    @Test
    void goodRowsAreImportedAndBadOnesReported() throws Exception {
        Account user = register();

        String job = importCsv(user, CSV);

        assertThat(FlowTest.<String>read(job, "$.status")).isEqualTo("COMPLETED");
        assertThat(FlowTest.<String>read(job, "$.fileFormat")).isEqualTo("CSV");
        assertThat(FlowTest.<String>read(job, "$.fileName")).isEqualTo("applications.csv");
        assertThat(counts(job)).containsExactly(4, 2, 2);
        assertThat(FlowTest.<String>read(job, "$.errorReport").lines().toList())
                .containsExactly(
                        "Ignored columns: Favourite colour",
                        "Row 4: Role title is required",
                        "Row 5: Status: 'Hired' is not a stage. Use Bookmarked, Applied, Interviewing, Offer Received, "
                                + "Rejected or Withdrawn");

        String applications = fetch(user, "/api/applications?sortBy=company.name&ascending=true");
        assertThat(FlowTest.<List<String>>read(applications, "$.content[*].companyName"))
                .containsExactly("Acme", "Globex");
        assertThat(FlowTest.<List<String>>read(applications, "$.content[*].status"))
                .containsExactly("APPLIED", "BOOKMARKED");
        assertThat(FlowTest.<Double>read(applications, "$.content[0].salaryMin"))
                .isEqualTo(120000.0);
        assertThat(FlowTest.<Double>read(applications, "$.content[0].salaryMax"))
                .isEqualTo(150000.0);
        assertThat(FlowTest.<String>read(applications, "$.content[0].appliedDate"))
                .isEqualTo("2026-11-20");

        String history = fetch(user, "/api/imports");
        assertThat(FlowTest.<List<Integer>>read(history, "$.content[*].id")).containsExactly((int) number(job, "$.id"));
    }

    @Test
    void rowsThatAreThereAlreadyAreSkippedUnlessAskedFor() throws Exception {
        Account user = register();
        importCsv(user, CSV);

        String again = importCsv(user, CSV);
        assertThat(counts(again)).containsExactly(4, 0, 2);
        assertThat(FlowTest.<String>read(again, "$.errorReport"))
                .contains(
                        "Row 2: skipped, you already have this application",
                        "Row 3: skipped, you already have this application");

        String anyway = body(importFile(user, "applications.csv", CSV.getBytes(StandardCharsets.UTF_8), false)
                .andExpect(status().isCreated()));
        assertThat(counts(anyway)).containsExactly(4, 2, 2);
        assertThat(FlowTest.<Integer>read(fetch(user, "/api/applications"), "$.totalElements"))
                .isEqualTo(4);
    }

    @Test
    void anExcelFileImportsTheSameWay() throws Exception {
        Account user = register();

        String job = body(importFile(user, "jobs.xlsx", workbook(), true).andExpect(status().isCreated()));

        assertThat(FlowTest.<String>read(job, "$.fileFormat")).isEqualTo("XLSX");
        assertThat(counts(job)).containsExactly(1, 1, 0);
        String applications = fetch(user, "/api/applications");
        assertThat(FlowTest.<String>read(applications, "$.content[0].companyName"))
                .isEqualTo("Acme");
        assertThat(FlowTest.<String>read(applications, "$.content[0].appliedDate"))
                .isEqualTo("2026-03-09");
        assertThat(FlowTest.<Double>read(applications, "$.content[0].salaryMin"))
                .isEqualTo(95000.0);
    }

    @Test
    void undoingAnImportRemovesItsApplicationsButNotItsCompanies() throws Exception {
        Account user = register();
        createApplication(user, "{\"companyName\":\"Acme\",\"roleTitle\":\"Added by hand\"}");
        long job = number(importCsv(user, CSV), "$.id");

        send(user, delete("/api/imports/{id}", job))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deletedApplications").value(2));

        assertThat(FlowTest.<List<String>>read(fetch(user, "/api/applications"), "$.content[*].roleTitle"))
                .containsExactly("Added by hand");
        assertThat(FlowTest.<List<String>>read(fetch(user, "/api/companies"), "$.content[*].name"))
                .containsExactly("Acme", "Globex");
        send(user, get("/api/imports/{id}", job)).andExpect(status().isNotFound());
        assertThat(FlowTest.<Integer>read(fetch(user, "/api/imports"), "$.totalElements"))
                .isZero();
    }

    @Test
    void aFileThatCannotBeReadIsRefusedAndLeavesNoTrace() throws Exception {
        Account user = register();
        byte[] csv = "Company,Role title\nAcme,Engineer\n".getBytes(StandardCharsets.UTF_8);

        refused(user, "jobs.xls", csv, "Old .xls files are not supported. Save the file as .xlsx or .csv.");
        refused(user, "jobs.txt", csv, "Only .csv and .xlsx files can be imported");
        refused(
                user,
                "jobs.xlsx",
                csv,
                "This is not an Excel (.xlsx) file. In Excel, use Save As and choose Excel Workbook.");
        refused(user, "jobs.csv", workbook(), "This looks like a binary file, not a CSV text file");
        refused(
                user,
                "jobs.csv",
                "Company\nAcme\n".getBytes(StandardCharsets.UTF_8),
                "Missing required column(s): Role title. Download the template to see the expected columns.");

        assertThat(FlowTest.<Integer>read(fetch(user, "/api/imports"), "$.totalElements"))
                .isZero();
        assertThat(FlowTest.<Integer>read(fetch(user, "/api/applications"), "$.totalElements"))
                .isZero();
    }

    @Test
    void theTemplatesImportAsTheyAre() throws Exception {
        Account user = register();

        for (String format : List.of("csv", "xlsx")) {
            byte[] template = send(user, get("/api/imports/template?format=" + format))
                    .andExpect(status().isOk())
                    .andReturn()
                    .getResponse()
                    .getContentAsByteArray();

            String job =
                    body(importFile(user, "template." + format, template, false).andExpect(status().isCreated()));
            assertThat(counts(job)).containsExactly(1, 1, 0);
        }
    }

    private void refused(Account user, String fileName, byte[] file, String message) throws Exception {
        importFile(user, fileName, file, true)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(message));
    }

    private static List<Integer> counts(String job) {
        return List.of(
                FlowTest.<Integer>read(job, "$.totalRows"),
                FlowTest.<Integer>read(job, "$.importedRows"),
                FlowTest.<Integer>read(job, "$.failedRows"));
    }

    private static byte[] workbook() throws IOException {
        try (XSSFWorkbook workbook = new XSSFWorkbook();
                ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet();
            Row header = sheet.createRow(0);
            List<String> names = List.of("Company", "Role title", "Applied date", "Salary min");
            for (int i = 0; i < names.size(); i++) {
                header.createCell(i).setCellValue(names.get(i));
            }
            CellStyle date = workbook.createCellStyle();
            date.setDataFormat((short) 14); // the built-in date layout
            Row row = sheet.createRow(1);
            row.createCell(0).setCellValue("Acme");
            row.createCell(1).setCellValue("Engineer");
            row.createCell(2).setCellValue(LocalDate.of(2026, 3, 9));
            row.getCell(2).setCellStyle(date);
            row.createCell(3).setCellValue(95000);
            workbook.write(out);
            return out.toByteArray();
        }
    }
}
