package com.careercrack.careercrack.transfer.dto;

import com.careercrack.careercrack.application.dto.ActivityResponse;
import com.careercrack.careercrack.application.dto.ApplicationResponse;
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
