package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careercrack.careercrack.support.ApiTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.core.env.Environment;
import org.springframework.test.context.ActiveProfiles;

/** Starts with the production settings, replacing only what needs Google Cloud. */
@ActiveProfiles("prod")
@SpringBootTest(
        properties = {"app.storage.type=local", "app.storage.bucket=unused", "app.reminders.scheduler-token=test-only"})
@ExtendWith(OutputCaptureExtension.class)
class ProductionSettingsTest extends ApiTest {

    @Test
    void theApiDocumentationIsNotServed() throws Exception {
        mockMvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
        mockMvc.perform(get("/swagger-ui/index.html")).andExpect(status().isNotFound());
    }

    @Test
    void aDatabaseWithoutAMigrationHistoryIsNotTakenOver(@Autowired Environment environment) {
        // with it on, pointing production at the wrong database would mark it as set up and change it
        assertThat(environment.getProperty("spring.flyway.baseline-on-migrate")).isEqualTo("false");
    }

    @Test
    void sqlIsNotWrittenToTheLog(CapturedOutput output) throws Exception {
        register();

        assertThat(output.getAll()).doesNotContain("Hibernate:");
    }
}
