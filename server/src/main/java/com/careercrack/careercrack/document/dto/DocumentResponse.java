package com.careercrack.careercrack.document.dto;

import com.careercrack.careercrack.document.DocumentType;
import java.time.Instant;
import java.util.Comparator;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** There is deliberately no storageKey here: where the file lives on the server is never sent to the client. */
@Getter
@Setter
@NoArgsConstructor
public class DocumentResponse {

    /** The order inside an application: resume, cover letter, other; then by name, newest version first. */
    public static final Comparator<DocumentResponse> APPLICATION_ORDER = Comparator.comparing(
                    DocumentResponse::getDocType)
            .thenComparing(DocumentResponse::getName, String.CASE_INSENSITIVE_ORDER)
            .thenComparing(DocumentResponse::getVersion, Comparator.reverseOrder());

    private Long id;
    private DocumentType docType;
    private String name;
    private Integer version;
    private String fileName;
    private String contentType;
    private Long fileSize;
    private String notes;
    private Instant createdAt;
}
