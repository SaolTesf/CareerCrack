package com.careercrack.careercrack.document;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class DocumentFileTypeTest {

    private static byte[] bytes(int... values) {
        byte[] out = new byte[values.length];
        for (int i = 0; i < values.length; i++) {
            out[i] = (byte) values[i];
        }
        return out;
    }

    // ---- by content ----

    @Test
    void recognisesAPdfByItsHeader() {
        assertThat(DocumentFileType.detect("%PDF-1.7\n".getBytes(StandardCharsets.US_ASCII)))
                .contains(DocumentFileType.PDF);
    }

    @Test
    void recognisesAnOldWordFileByItsSignature() {
        assertThat(DocumentFileType.detect(bytes(0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 0x00)))
                .contains(DocumentFileType.DOC);
    }

    @Test
    void recognisesAZipBasedWordFileByItsSignature() {
        assertThat(DocumentFileType.detect(bytes('P', 'K', 0x03, 0x04, 0x14, 0x00)))
                .contains(DocumentFileType.DOCX);
    }

    @Test
    void doesNotRecogniseAProgramAPlainTextOrAnImage() {
        assertThat(DocumentFileType.detect(bytes('M', 'Z', 0x90, 0x00, 0x03, 0x00, 0x00, 0x00)))
                .isEmpty();
        assertThat(DocumentFileType.detect("hello world".getBytes(StandardCharsets.US_ASCII)))
                .isEmpty();
        assertThat(DocumentFileType.detect(bytes(0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A)))
                .isEmpty();
    }

    @Test
    void doesNotRecogniseABrokenOrTooShortHeader() {
        assertThat(DocumentFileType.detect(new byte[0])).isEmpty();
        assertThat(DocumentFileType.detect(bytes('%', 'P', 'D'))).isEmpty();
        assertThat(DocumentFileType.detect(null)).isEmpty();
    }

    // ---- by file name ----

    @Test
    void readsTheTypeFromTheExtensionIgnoringCase() {
        assertThat(DocumentFileType.fromFileName("resume.pdf")).contains(DocumentFileType.PDF);
        assertThat(DocumentFileType.fromFileName("Resume.PDF")).contains(DocumentFileType.PDF);
        assertThat(DocumentFileType.fromFileName("old.doc")).contains(DocumentFileType.DOC);
        assertThat(DocumentFileType.fromFileName("my.cover.letter.DocX")).contains(DocumentFileType.DOCX);
    }

    @Test
    void rejectsOtherOrMissingExtensions() {
        assertThat(DocumentFileType.fromFileName("notes.txt")).isEmpty();
        assertThat(DocumentFileType.fromFileName("resume.pdf.exe")).isEmpty();
        assertThat(DocumentFileType.fromFileName("resume")).isEmpty();
        assertThat(DocumentFileType.fromFileName("resume.")).isEmpty();
        assertThat(DocumentFileType.fromFileName(null)).isEmpty();
    }

    @Test
    void eachTypeHasTheContentTypeTheServerSendsOnDownload() {
        assertThat(DocumentFileType.PDF.contentType()).isEqualTo("application/pdf");
        assertThat(DocumentFileType.DOC.contentType()).isEqualTo("application/msword");
        assertThat(DocumentFileType.DOCX.contentType())
                .isEqualTo("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }
}
