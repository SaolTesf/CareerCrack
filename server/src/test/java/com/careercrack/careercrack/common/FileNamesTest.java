package com.careercrack.careercrack.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

class FileNamesTest {

    @Test
    void keepsOnlyTheNameOfAPath() {
        assertThat(FileNames.clean("../../etc/resume.pdf")).isEqualTo("resume.pdf");
        assertThat(FileNames.clean("C:\\Users\\me\\resume.pdf")).isEqualTo("resume.pdf");
    }

    @Test
    void dropsControlCharactersAndSurroundingSpace() {
        assertThat(FileNames.clean("  re\r\nsu\u2028me.pdf\t ")).isEqualTo("resume.pdf");
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"  ", "folder/", "\n"})
    void refusesAFileWithoutAName(String original) {
        assertThatThrownBy(() -> FileNames.clean(original))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("The file has no name");
    }
}
