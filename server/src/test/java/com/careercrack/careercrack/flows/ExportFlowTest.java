package com.careercrack.careercrack.flows;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVRecord;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletResponse;

/** What the CSV, Excel and backup downloads hold, and that text a spreadsheet would run is neutralised. */
class ExportFlowTest extends FlowTest {

    private static final List<String> HEADER = List.of(
            "Company",
            "Role title",
            "Status",
            "Salary min",
            "Salary max",
            "Currency",
            "Salary period",
            "Location",
            "Work mode",
            "Job URL",
            "Posting date",
            "Applied date",
            "Source",
            "Notes");

    // text that a spreadsheet would run as a formula, and an ordinary row
    private static final String FORMULAS = """
            {"companyName":"=SUM(A1)","roleTitle":"+Engineer","location":"-1+1","source":"@home",
             "notes":"=HYPERLINK(1)"}""";
    private static final String ORDINARY = """
            {"companyName":"Acme","roleTitle":"Backend","status":"APPLIED","salaryMin":120000.5,"salaryMax":150000,
             "salaryCurrency":"eur","salaryPeriod":"YEARLY","location":"Austin, TX","workMode":"HYBRID",
             "jobUrl":"https://example.com/1","postingDate":"2026-01-05","appliedDate":"2026-01-10",
             "source":"Referral","notes":"Call back"}""";

    @Test
    void theCsvExportHasEveryColumnAndNeutralisesFormulas() throws Exception {
        Account user = register();
        createApplication(user, FORMULAS);
        createApplication(user, ORDINARY);

        MockHttpServletResponse response = download(user, "/api/export/applications?format=csv");

        assertThat(response.getContentType()).isEqualTo("text/csv;charset=UTF-8");
        assertThat(response.getHeader(HttpHeaders.CONTENT_DISPOSITION))
                .matches("attachment; filename=\"careercrack-applications-\\d{4}-\\d{2}-\\d{2}\\.csv\"");
        List<List<String>> rows = csv(response.getContentAsByteArray());
        assertThat(rows.get(0)).isEqualTo(HEADER);
        assertThat(rows.get(1))
                .containsExactly(
                        "'=SUM(A1)",
                        "'+Engineer",
                        "BOOKMARKED",
                        "",
                        "",
                        "USD",
                        "YEARLY",
                        "'-1+1",
                        "",
                        "",
                        "",
                        "",
                        "'@home",
                        "'=HYPERLINK(1)");
        assertThat(rows.get(2))
                .containsExactly(
                        "Acme",
                        "Backend",
                        "APPLIED",
                        "120000.50",
                        "150000.00",
                        "EUR",
                        "YEARLY",
                        "Austin, TX",
                        "HYBRID",
                        "https://example.com/1",
                        "2026-01-05",
                        "2026-01-10",
                        "Referral",
                        "Call back");
    }

    @Test
    void theExcelExportHoldsTheSameRows() throws Exception {
        Account user = register();
        createApplication(user, FORMULAS);
        createApplication(user, ORDINARY);

        MockHttpServletResponse response = download(user, "/api/export/applications?format=xlsx");

        assertThat(response.getContentType())
                .isEqualTo("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        try (XSSFWorkbook workbook = new XSSFWorkbook(new ByteArrayInputStream(response.getContentAsByteArray()))) {
            Sheet sheet = workbook.getSheet("Applications");
            assertThat(sheet.getLastRowNum()).isEqualTo(2);
            Row formulas = sheet.getRow(1);
            assertThat(formulas.getCell(0).getCellType()).isEqualTo(CellType.STRING);
            assertThat(formulas.getCell(0).getStringCellValue()).isEqualTo("'=SUM(A1)");
            assertThat(formulas.getCell(13).getStringCellValue()).isEqualTo("'=HYPERLINK(1)");
            assertThat(sheet.getRow(2).getCell(3).getNumericCellValue()).isEqualTo(120000.5);
        }
    }

    @Test
    void anExportedFileImportsAsTheDataWasTyped() throws Exception {
        Account user = register();
        createApplication(user, FORMULAS);
        createApplication(user, ORDINARY);
        byte[] file = download(user, "/api/export/applications?format=csv").getContentAsByteArray();
        Account other = register();

        importFile(other, "export.csv", file, true).andExpect(status().isCreated());

        List<List<String>> again =
                csv(download(other, "/api/export/applications?format=csv").getContentAsByteArray());
        assertThat(again).isEqualTo(csv(file));
        assertThat(FlowTest.<List<String>>read(
                        fetch(other, "/api/applications?sortBy=company.name&ascending=true"),
                        "$.content[*].companyName"))
                .containsExactlyInAnyOrder("=SUM(A1)", "Acme");
    }

    @Test
    void theBackupHoldsEverythingTheUserTracks() throws Exception {
        Account user = register();
        long company = createCompany(user, "=SUM(A1)");
        long contact = createContact(user, company, "Dana");
        long application = createApplication(user, "{\"companyId\":" + company + ",\"roleTitle\":\"Engineer\"}");
        createEvent(user, application, "Interview", "2030-01-15T10:00:00Z");
        sendJson(user, post("/api/applications/{id}/activities", application), "{\"title\":\"Recruiter screen\"}")
                .andExpect(status().isCreated());
        long resume = uploadDocument(user, "RESUME", "Resume");
        sendJson(user, put("/api/applications/{id}/contacts", application), "{\"contactIds\":[" + contact + "]}")
                .andExpect(status().isOk());
        sendJson(user, put("/api/applications/{id}/documents", application), "{\"documentIds\":[" + resume + "]}")
                .andExpect(status().isOk());

        MockHttpServletResponse response = download(user, "/api/export/backup");

        assertThat(response.getHeader(HttpHeaders.CONTENT_DISPOSITION))
                .matches("attachment; filename=\"careercrack-backup-\\d{4}-\\d{2}-\\d{2}\\.json\"");
        String backup = response.getContentAsString(StandardCharsets.UTF_8);
        assertThat(FlowTest.<Integer>read(backup, "$.version")).isEqualTo(1);
        Instant.parse(FlowTest.<String>read(backup, "$.exportedAt"));
        // a backup is data, not a spreadsheet, so text is kept as it is
        assertThat(FlowTest.<String>read(backup, "$.companies[0].name")).isEqualTo("=SUM(A1)");
        assertThat(FlowTest.<String>read(backup, "$.contacts[0].name")).isEqualTo("Dana");
        assertThat(FlowTest.<String>read(backup, "$.applications[0].application.roleTitle"))
                .isEqualTo("Engineer");
        assertThat(FlowTest.<List<String>>read(backup, "$.applications[0].application.statusHistory[*].toStatus"))
                .containsExactly("BOOKMARKED");
        assertThat(FlowTest.<List<String>>read(backup, "$.applications[0].application.events[*].title"))
                .containsExactly("Interview");
        assertThat(FlowTest.<List<String>>read(backup, "$.applications[0].application.contacts[*].name"))
                .containsExactly("Dana");
        assertThat(FlowTest.<List<String>>read(backup, "$.applications[0].application.documents[*].name"))
                .containsExactly("Resume");
        assertThat(FlowTest.<List<String>>read(backup, "$.applications[0].activities[*].title"))
                .containsExactly("Recruiter screen");
    }

    private MockHttpServletResponse download(Account user, String path) throws Exception {
        return send(user, get(path)).andExpect(status().isOk()).andReturn().getResponse();
    }

    private static List<List<String>> csv(byte[] file) throws IOException {
        String text = new String(file, StandardCharsets.UTF_8);
        // Excel needs the byte order mark to read non-English letters
        assertThat(text).startsWith("\uFEFF");
        return CSVFormat.DEFAULT.parse(new StringReader(text.substring(1))).getRecords().stream()
                .map(CSVRecord::toList)
                .toList();
    }
}
