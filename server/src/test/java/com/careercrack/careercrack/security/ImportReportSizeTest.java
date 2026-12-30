package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.support.ApiTest;
import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;

/** An import report is saved, and up to a hundred are sent at once, so what a file says cannot make it grow. */
class ImportReportSizeTest extends ApiTest {

    @Test
    void aReportStaysShortHoweverLongTheTextInTheFile() throws Exception {
        Account user = register();
        String csv = "Company,Role title,Status," + "h".repeat(200_000) + "\n" + "Acme,Engineer," + "s".repeat(200_000)
                + ",x\n";
        var file = new MockMultipartFile("file", "long.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8));

        String body = mockMvc.perform(
                        multipart("/api/imports").file(file).header(HttpHeaders.AUTHORIZATION, user.bearer()))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        String report = JsonPath.read(body, "$.errorReport");
        assertThat(report).contains("Ignored columns:", "Row 2:").hasSizeLessThan(5_000);
    }
}
