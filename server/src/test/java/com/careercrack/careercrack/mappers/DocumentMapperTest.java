package com.careercrack.careercrack.mappers;

import static org.assertj.core.api.Assertions.assertThat;

import com.careercrack.careercrack.dtos.DocumentResponse;
import com.careercrack.careercrack.enums.DocumentType;
import com.careercrack.careercrack.models.Document;
import java.lang.reflect.Field;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

class DocumentMapperTest {

    private final DocumentMapper mapper = Mappers.getMapper(DocumentMapper.class);

    @Test
    void toResponseCopiesTheDetails() {
        Document document = new Document();
        document.setId(11L);
        document.setDocType(DocumentType.COVER_LETTER);
        document.setName("Acme cover letter");
        document.setVersion(2);
        document.setFileName("acme_cover_v2.docx");
        document.setContentType("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        document.setFileSize(20480L);
        document.setNotes("Shorter intro");
        document.setCreatedAt(Instant.parse("2026-11-20T09:30:00Z"));

        DocumentResponse response = mapper.toResponse(document);

        assertThat(response.getId()).isEqualTo(11L);
        assertThat(response.getDocType()).isEqualTo(DocumentType.COVER_LETTER);
        assertThat(response.getName()).isEqualTo("Acme cover letter");
        assertThat(response.getVersion()).isEqualTo(2);
        assertThat(response.getFileName()).isEqualTo("acme_cover_v2.docx");
        assertThat(response.getFileSize()).isEqualTo(20480L);
        assertThat(response.getNotes()).isEqualTo("Shorter intro");
        assertThat(response.getCreatedAt()).isEqualTo(Instant.parse("2026-11-20T09:30:00Z"));
    }

    @Test
    void theResponseCanNeverCarryTheStorageKey() {
        assertThat(DocumentResponse.class.getDeclaredFields())
                .extracting(Field::getName)
                .doesNotContain("storageKey");
    }
}
