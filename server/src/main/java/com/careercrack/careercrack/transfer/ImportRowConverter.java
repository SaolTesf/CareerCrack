package com.careercrack.careercrack.transfer;

import com.careercrack.careercrack.application.ApplicationStatus;
import com.careercrack.careercrack.application.SalaryPeriod;
import com.careercrack.careercrack.application.WorkMode;
import com.careercrack.careercrack.application.dto.ApplicationRequest;
import com.careercrack.careercrack.transfer.dto.ApplicationImportRow;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.Function;

/**
 * Turns the raw text of one row into an ApplicationRequest, forgiving the ways people write things:
 * "Offer Received", "offer received" and "OFFER_RECEIVED" are the same stage, "$120,000" and "120k" are numbers.
 * A cell it cannot understand is reported by name; the rules about lengths and required fields are checked afterwards
 * by the normal validation of ApplicationRequest, so a file is held to the same rules as the form.
 */
final class ImportRowConverter {

    record Converted(ApplicationRequest request, List<String> problems) {}

    // The US order (month first) is used for dates with slashes, because "03/04/2026" cannot be told apart otherwise.
    // STRICT stops "2026-02-30" from quietly becoming the 28th.
    private static final List<DateTimeFormatter> DATE_FORMATS = List.of(
            DateTimeFormatter.ISO_LOCAL_DATE,
            strict("M/d/uuuu"),
            strict("uuuu/M/d"),
            strict("MMM d, uuuu"),
            strict("d MMM uuuu"));

    private static final int MAX_NUMBER_LENGTH = 30;

    private ImportRowConverter() {}

    private static DateTimeFormatter strict(String pattern) {
        return DateTimeFormatter.ofPattern(pattern, Locale.ENGLISH).withResolverStyle(ResolverStyle.STRICT);
    }

    static Converted convert(ApplicationImportRow row) {
        List<String> problems = new ArrayList<>();
        ApplicationRequest request = new ApplicationRequest();
        request.setCompanyName(row.getCompanyName());
        request.setRoleTitle(row.getRoleTitle());
        request.setStatus(parse(problems, "Status", row.getStatus(), ImportRowConverter::status));
        request.setSalaryMin(parse(problems, "Salary min", row.getSalaryMin(), ImportRowConverter::money));
        request.setSalaryMax(parse(problems, "Salary max", row.getSalaryMax(), ImportRowConverter::money));
        request.setSalaryCurrency(currency(row.getSalaryCurrency()));
        request.setSalaryPeriod(parse(problems, "Salary period", row.getSalaryPeriod(), ImportRowConverter::period));
        request.setLocation(row.getLocation());
        request.setWorkMode(parse(problems, "Work mode", row.getWorkMode(), ImportRowConverter::workMode));
        request.setJobUrl(row.getJobUrl());
        request.setPostingDate(parse(problems, "Posting date", row.getPostingDate(), ImportRowConverter::date));
        request.setAppliedDate(parse(problems, "Applied date", row.getAppliedDate(), ImportRowConverter::date));
        request.setSource(row.getSource());
        request.setNotes(row.getNotes());
        return new Converted(request, problems);
    }

    // an empty cell means "not given", and a bad one is reported with the column's name
    private static <T> T parse(List<String> problems, String column, String text, Function<String, T> parser) {
        if (text == null || text.isBlank()) {
            return null;
        }
        try {
            return parser.apply(text.strip());
        } catch (IllegalArgumentException e) {
            problems.add(column + ": " + e.getMessage());
            return null;
        }
    }

    static ApplicationStatus status(String text) {
        return switch (lettersOnly(text)) {
            case "BOOKMARKED", "SAVED", "WISHLIST", "INTERESTED" -> ApplicationStatus.BOOKMARKED;
            case "APPLIED", "SUBMITTED" -> ApplicationStatus.APPLIED;
            case "INTERVIEWING", "INTERVIEW" -> ApplicationStatus.INTERVIEWING;
            case "OFFERRECEIVED", "OFFER" -> ApplicationStatus.OFFER_RECEIVED;
            case "REJECTED", "REJECTION" -> ApplicationStatus.REJECTED;
            case "WITHDRAWN" -> ApplicationStatus.WITHDRAWN;
            default ->
                throw new IllegalArgumentException(
                        "'" + text
                                + "' is not a stage. Use Bookmarked, Applied, Interviewing, Offer Received, Rejected or Withdrawn");
        };
    }

    static WorkMode workMode(String text) {
        return switch (lettersOnly(text)) {
            case "REMOTE", "WFH", "WORKFROMHOME" -> WorkMode.REMOTE;
            case "HYBRID" -> WorkMode.HYBRID;
            case "ONSITE", "OFFICE", "INOFFICE", "INPERSON" -> WorkMode.ONSITE;
            default ->
                throw new IllegalArgumentException("'" + text + "' is not a work mode. Use Remote, Hybrid or On-site");
        };
    }

    static SalaryPeriod period(String text) {
        return switch (lettersOnly(text)) {
            case "YEARLY", "ANNUAL", "ANNUALLY", "YEAR", "PERYEAR" -> SalaryPeriod.YEARLY;
            case "HOURLY", "HOUR", "PERHOUR" -> SalaryPeriod.HOURLY;
            default ->
                throw new IllegalArgumentException("'" + text + "' is not a salary period. Use Yearly or Hourly");
        };
    }

    /** Accepts 120000, 120,000, $120,000 and 120k. */
    static BigDecimal money(String text) {
        String cleaned = text.replaceAll("[\\s$€£,]", "");
        BigDecimal multiplier = BigDecimal.ONE;
        if (cleaned.toLowerCase(Locale.ROOT).endsWith("k")) {
            multiplier = BigDecimal.valueOf(1000);
            cleaned = cleaned.substring(0, cleaned.length() - 1);
        }
        // converting a number of millions of digits takes minutes, and no salary comes near this length
        if (cleaned.length() > MAX_NUMBER_LENGTH) {
            throw new IllegalArgumentException("the number is too long to be a salary");
        }
        try {
            return new BigDecimal(cleaned).multiply(multiplier);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("'" + text + "' is not a number");
        }
    }

    /** Accepts 2026-11-20 (also with a time after it), 11/20/2026, 2026/11/20, Nov 20, 2026 and 20 Nov 2026. */
    static LocalDate date(String text) {
        String day = text.matches("\\d{4}-\\d{2}-\\d{2}[T ].*") ? text.substring(0, 10) : text;
        for (DateTimeFormatter format : DATE_FORMATS) {
            try {
                return LocalDate.parse(day, format);
            } catch (DateTimeParseException ignored) {
                // try the next layout
            }
        }
        throw new IllegalArgumentException("'" + text + "' is not a date. Use 2026-11-20 or 11/20/2026");
    }

    // symbols are turned into codes; anything else is left for the normal 3-letter check
    private static String currency(String text) {
        if (text == null) {
            return null;
        }
        return switch (text.strip()) {
            case "$" -> "USD";
            case "€" -> "EUR";
            case "£" -> "GBP";
            default -> text.strip();
        };
    }

    private static String lettersOnly(String text) {
        return text.toUpperCase(Locale.ROOT).replaceAll("[^A-Z]", "");
    }
}
