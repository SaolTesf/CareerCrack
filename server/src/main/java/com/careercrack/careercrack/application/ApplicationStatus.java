package com.careercrack.careercrack.application;

/** Pipeline stage. Names must match the CHECK constraints on applications.status and application_status_history. */
public enum ApplicationStatus {
    BOOKMARKED,
    APPLIED,
    INTERVIEWING,
    OFFER_RECEIVED,
    REJECTED,
    WITHDRAWN
}
