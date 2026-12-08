package com.careercrack.careercrack.dtos;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

/** One application in the backup, with everything recorded about it. */
@Getter
@AllArgsConstructor
public class BackupEntry {
    private final ApplicationResponse application;
    private final List<ActivityResponse> activities;
}
