package com.careercrack.careercrack.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

import java.time.Duration;
import org.junit.jupiter.api.Test;

class ImportRowConverterTest {

    @Test
    void readsTheUsualWaysOfWritingASalary() {
        assertThat(ImportRowConverter.money("120000")).isEqualByComparingTo("120000");
        assertThat(ImportRowConverter.money("$120,000.50")).isEqualByComparingTo("120000.50");
        assertThat(ImportRowConverter.money("120k")).isEqualByComparingTo("120000");
        assertThat(ImportRowConverter.money("1.2E5")).isEqualByComparingTo("120000");
    }

    @Test
    void aNumberTooLongToBeASalaryIsNotConverted() {
        String digits = "9".repeat(2_000_000);

        // converting it takes about a minute, and ten times as long a number would take over an hour
        assertTimeoutPreemptively(
                Duration.ofSeconds(5),
                () -> assertThatThrownBy(() -> ImportRowConverter.money(digits))
                        .isInstanceOf(IllegalArgumentException.class)
                        .hasMessage("the number is too long to be a salary"));
    }
}
