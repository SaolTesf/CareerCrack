package com.careercrack.careercrack.contact.dto;

import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class ContactResponse {
    private Long id;
    private Long companyId;
    private String companyName;
    private String name;
    private String contactRole;
    private String email;
    private String phone;
    private String linkedinUrl;
    private String notes;
    private Instant createdAt;
    private Instant updatedAt;
}
