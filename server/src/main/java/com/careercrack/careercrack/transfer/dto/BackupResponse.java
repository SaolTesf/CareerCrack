package com.careercrack.careercrack.transfer.dto;

import com.careercrack.careercrack.company.dto.CompanyResponse;
import com.careercrack.careercrack.contact.dto.ContactResponse;
import java.time.Instant;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * Everything the user has tracked, as one JSON document. Document files are not included, only their details.
 * "version" is the shape of this file, so a future restore can tell which layout it is reading.
 */
@Getter
@AllArgsConstructor
public class BackupResponse {
    private final Instant exportedAt;
    private final int version;
    private final List<CompanyResponse> companies;
    private final List<ContactResponse> contacts;
    private final List<BackupEntry> applications;
}
