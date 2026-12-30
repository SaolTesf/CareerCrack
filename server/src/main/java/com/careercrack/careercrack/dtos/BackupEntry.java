package com.careercrack.careercrack.dtos;

import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;

/** One application in the backup, with everything recorded about it. */
@Getter
@AllArgsConstructor
public class BackupEntry {
    private final ApplicationResponse application;
    private final List<ActivityResponse> activities;
}
