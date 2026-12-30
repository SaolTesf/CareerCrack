package com.careercrack.careercrack.transfer;

import com.careercrack.careercrack.transfer.dto.ApplicationImportRow;
import java.util.Locale;
import java.util.Optional;

/**
 * The columns of an import or export file, in the order they are written. A header is recognised by its letters and digits
 * only, in any case, so "Role Title", "role_title" and "Position" all find the same column.
 */
public enum ImportColumn {
    COMPANY("Company", true, "company", "companyname", "employer", "organization", "organisation"),
    ROLE("Role title", true, "role", "roletitle", "title", "position", "jobtitle"),
    STATUS("Status", false, "status", "stage"),
    SALARY_MIN("Salary min", false, "salarymin", "minsalary", "minimumsalary", "salaryfrom"),
    SALARY_MAX("Salary max", false, "salarymax", "maxsalary", "maximumsalary", "salaryto"),
    CURRENCY("Currency", false, "currency", "salarycurrency"),
    SALARY_PERIOD("Salary period", false, "salaryperiod", "period", "payperiod"),
    LOCATION("Location", false, "location", "city"),
    WORK_MODE("Work mode", false, "workmode", "remote", "mode", "worktype"),
    JOB_URL("Job URL", false, "joburl", "url", "link", "joblink", "postinglink"),
    POSTING_DATE("Posting date", false, "postingdate", "posted", "dateposted", "posteddate"),
    APPLIED_DATE("Applied date", false, "applieddate", "dateapplied", "applied"),
    SOURCE("Source", false, "source"),
    NOTES("Notes", false, "notes", "note", "comments");

    private final String label;
    private final boolean required;
    private final String[] aliases;

    ImportColumn(String label, boolean required, String... aliases) {
        this.label = label;
        this.required = required;
        this.aliases = aliases;
    }

    /** The header written in exported files and in the template. */
    public String label() {
        return label;
    }

    public boolean required() {
        return required;
    }

    /** Finds the column a header means, or nothing if it is not one of ours. */
    public static Optional<ImportColumn> fromHeader(String header) {
        if (header == null) {
            return Optional.empty();
        }
        String key = header.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
        for (ImportColumn column : values()) {
            for (String alias : column.aliases) {
                if (alias.equals(key)) {
                    return Optional.of(column);
                }
            }
        }
        return Optional.empty();
    }

    /** Puts a cell's text into the matching field of the row. */
    public void apply(ApplicationImportRow row, String value) {
        switch (this) {
            case COMPANY -> row.setCompanyName(value);
            case ROLE -> row.setRoleTitle(value);
            case STATUS -> row.setStatus(value);
            case SALARY_MIN -> row.setSalaryMin(value);
            case SALARY_MAX -> row.setSalaryMax(value);
            case CURRENCY -> row.setSalaryCurrency(value);
            case SALARY_PERIOD -> row.setSalaryPeriod(value);
            case LOCATION -> row.setLocation(value);
            case WORK_MODE -> row.setWorkMode(value);
            case JOB_URL -> row.setJobUrl(value);
            case POSTING_DATE -> row.setPostingDate(value);
            case APPLIED_DATE -> row.setAppliedDate(value);
            case SOURCE -> row.setSource(value);
            case NOTES -> row.setNotes(value);
        }
    }
}
