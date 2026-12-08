package com.careercrack.careercrack.dtos;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.Instant;
import java.util.List;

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
