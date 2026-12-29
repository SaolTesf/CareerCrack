package com.careercrack.careercrack.security;

import com.careercrack.careercrack.support.ApiTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Starts with the production settings, replacing only what needs Google Cloud. */
@ActiveProfiles("prod")
@SpringBootTest(properties = {
        "app.storage.type=local",
        "app.storage.bucket=unused",
        "app.reminders.scheduler-token=test-only"
})
@ExtendWith(OutputCaptureExtension.class)
class ProductionSettingsTest extends ApiTest {

    @Test
    void theApiDocumentationIsNotServed() throws Exception {
        mockMvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
        mockMvc.perform(get("/swagger-ui/index.html")).andExpect(status().isNotFound());
    }

    @Test
    void sqlIsNotWrittenToTheLog(CapturedOutput output) throws Exception {
        register();

        assertThat(output.getAll()).doesNotContain("Hibernate:");
    }
}
