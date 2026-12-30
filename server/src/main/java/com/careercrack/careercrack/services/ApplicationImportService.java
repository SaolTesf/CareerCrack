package com.careercrack.careercrack.services;

import com.careercrack.careercrack.application.ApplicationService;
import com.careercrack.careercrack.application.JobApplicationRepository;
import com.careercrack.careercrack.application.dto.ApplicationRequest;
import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.ConflictException;
import com.careercrack.careercrack.common.PageRequests;
import com.careercrack.careercrack.common.PageResponse;
import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.common.ServerBusyException;
import com.careercrack.careercrack.common.StorageException;
import com.careercrack.careercrack.company.CompanyRepository;
import com.careercrack.careercrack.config.ImportProperties;
import com.careercrack.careercrack.document.DocumentFileType;
import com.careercrack.careercrack.dtos.ApplicationImportRow;
import com.careercrack.careercrack.dtos.ImportJobResponse;
import com.careercrack.careercrack.dtos.ImportUndoResponse;
import com.careercrack.careercrack.enums.ImportFormat;
import com.careercrack.careercrack.enums.ImportStatus;
import com.careercrack.careercrack.mappers.ImportJobMapper;
import com.careercrack.careercrack.models.ImportJob;
import com.careercrack.careercrack.repositories.ImportJobRepository;
import com.careercrack.careercrack.user.User;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

/**
 * Imports applications from a CSV or Excel file.
 *
 * Every row is saved in a transaction of its own, so one bad row never blocks the others, and the import
 * is recorded as an ImportJob with a row-by-row report. The applications it creates are tagged with the job,
 * which is what lets the whole import be undone. The import itself is deliberately not one big transaction.
 */
@Slf4j
@Service
public class ApplicationImportService {

    private static final Set<String> SORT_FIELDS = Set.of("createdAt");
    // the report is stored as text, so it is kept to a size that always fits
    private static final int MAX_REPORT_LINES = 200;

    private final ImportJobRepository importJobRepository;
    private final JobApplicationRepository applicationRepository;
    private final CompanyRepository companyRepository;
    private final ApplicationService applicationService;
    private final CsvImportReader csvReader;
    private final XlsxImportReader xlsxReader;
    private final Validator validator;
    private final ImportJobMapper importJobMapper;
    private final ImportProperties properties;
    private final CurrentUserService currentUserService;
    private final TransactionTemplate transactions;
    // fair, so that whoever has waited longest goes next
    private final ReentrantLock turn = new ReentrantLock(true);

    public ApplicationImportService(
            ImportJobRepository importJobRepository,
            JobApplicationRepository applicationRepository,
            CompanyRepository companyRepository,
            ApplicationService applicationService,
            CsvImportReader csvReader,
            XlsxImportReader xlsxReader,
            Validator validator,
            ImportJobMapper importJobMapper,
            ImportProperties properties,
            CurrentUserService currentUserService,
            PlatformTransactionManager transactionManager) {
        this.importJobRepository = importJobRepository;
        this.applicationRepository = applicationRepository;
        this.companyRepository = companyRepository;
        this.applicationService = applicationService;
        this.csvReader = csvReader;
        this.xlsxReader = xlsxReader;
        this.validator = validator;
        this.importJobMapper = importJobMapper;
        this.properties = properties;
        this.currentUserService = currentUserService;
        this.transactions = new TransactionTemplate(transactionManager);
    }

    // ---- import ----

    /**
     * Reads the file and saves every good row. A file that cannot be read at all (wrong type, missing columns,
     * too many rows) is refused with a 400 and leaves no trace. Otherwise the result is the finished ImportJob,
     * whose report lists the rows that failed or were skipped as duplicates.
     * <p>
     * One import runs at a time: the rows of a large file take a good part of the memory until the last one is saved,
     * and uploads can arrive together. An upload that waits too long for its turn is refused with a 503.
     */
    public ImportJobResponse importFile(MultipartFile file, boolean skipDuplicates) {
        User user = currentUserService.getCurrentUser();
        String fileName = cleanFileName(file.getOriginalFilename());
        ImportFormat format = formatOf(fileName);
        if (file.isEmpty()) {
            throw new BadRequestException("The file is empty");
        }
        checkContent(file, format);

        waitForTurn();
        try {
            return run(user, fileName, format, parse(file, format), skipDuplicates);
        } finally {
            turn.unlock();
        }
    }

    private void waitForTurn() {
        try {
            if (turn.tryLock(properties.getMaxWait().toMillis(), TimeUnit.MILLISECONDS)) {
                return;
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        throw new ServerBusyException("Another import is still running. Try again in a minute.");
    }

    private ImportJobResponse run(
            User user, String fileName, ImportFormat format, ParsedImport parsed, boolean skipDuplicates) {
        ImportJob job = transactions.execute(status -> {
            ImportJob created = new ImportJob();
            created.setUser(user);
            created.setFileName(fileName);
            created.setFileFormat(format);
            created.setStatus(ImportStatus.PENDING);
            created.setTotalRows(parsed.rows().size());
            return importJobRepository.save(created);
        });

        Tally tally = new Tally();
        Report report = new Report();
        if (!parsed.ignoredColumns().isEmpty()) {
            report.add("Ignored columns: " + String.join(", ", parsed.ignoredColumns()));
        }
        for (ApplicationImportRow row : parsed.rows()) {
            saveRow(user.getId(), job, row, skipDuplicates, tally, report);
        }
        return finish(job.getId(), tally, report);
    }

    // saves one row in its own transaction; whatever goes wrong with it is recorded and the import carries on
    private void saveRow(
            Long userId, ImportJob job, ApplicationImportRow row, boolean skipDuplicates, Tally tally, Report report) {
        try {
            RowResult result = transactions.execute(status -> importRow(userId, job, row, skipDuplicates));
            switch (result.outcome()) {
                case IMPORTED -> tally.imported++;
                case SKIPPED -> {
                    tally.skipped++;
                    report.add("Row " + row.getRowNumber() + ": " + result.message());
                }
                case FAILED -> {
                    tally.failed++;
                    report.add("Row " + row.getRowNumber() + ": " + result.message());
                }
            }
        } catch (BadRequestException | ResourceNotFoundException | ConflictException e) {
            tally.failed++;
            report.add("Row " + row.getRowNumber() + ": " + e.getMessage());
        } catch (RuntimeException e) {
            // the details may name tables or columns, so they go to the log and not into the report
            log.warn("Import row {} could not be saved", row.getRowNumber(), e);
            tally.failed++;
            report.add("Row " + row.getRowNumber() + ": could not be saved");
        }
    }

    private RowResult importRow(Long userId, ImportJob job, ApplicationImportRow row, boolean skipDuplicates) {
        ImportRowConverter.Converted converted = ImportRowConverter.convert(row);
        ApplicationRequest request = converted.request();
        List<String> problems = new ArrayList<>(converted.problems());
        // the same rules as the form: required fields, lengths, salary range, currency code, link format
        problems.addAll(validator.validate(request).stream()
                .map(ConstraintViolation::getMessage)
                .sorted()
                .toList());
        if (!problems.isEmpty()) {
            return new RowResult(Outcome.FAILED, String.join("; ", problems));
        }
        if (skipDuplicates && isDuplicate(userId, request)) {
            return new RowResult(Outcome.SKIPPED, "skipped, you already have this application");
        }
        applicationService.createImported(job, request);
        return new RowResult(Outcome.IMPORTED, null);
    }

    // the same company, role title and applied date; a company that does not exist yet cannot have a duplicate
    private boolean isDuplicate(Long userId, ApplicationRequest request) {
        return companyRepository
                .findForUserByName(userId, request.getCompanyName().strip())
                .map(company -> applicationRepository.existsByUser_IdAndCompany_IdAndRoleTitleIgnoreCaseAndAppliedDate(
                        userId, company.getId(), request.getRoleTitle().strip(), request.getAppliedDate()))
                .orElse(false);
    }

    private ImportJobResponse finish(Long jobId, Tally tally, Report report) {
        return transactions.execute(status -> {
            ImportJob job = importJobRepository
                    .findById(jobId)
                    .orElseThrow(() -> new ResourceNotFoundException("Import not found"));
            job.setImportedRows(tally.imported);
            job.setFailedRows(tally.failed);
            // a file where not one row could be saved counts as failed; otherwise the import is done, with its report
            boolean nothingWorked = tally.imported == 0 && tally.failed > 0;
            job.setStatus(nothingWorked ? ImportStatus.FAILED : ImportStatus.COMPLETED);
            job.setErrorReport(report.text());
            job.setCompletedAt(Instant.now());
            return importJobMapper.toResponse(importJobRepository.saveAndFlush(job));
        });
    }

    // ---- history and undo ----

    @Transactional(readOnly = true)
    public PageResponse<ImportJobResponse> list(int page, int size) {
        Long userId = currentUserService.getCurrentUserId();
        return PageResponse.from(importJobRepository
                .findAllByUser_IdOrderByCreatedAtDesc(
                        userId, PageRequests.of(page, size, "createdAt", false, SORT_FIELDS))
                .map(importJobMapper::toResponse));
    }

    @Transactional(readOnly = true)
    public ImportJobResponse get(Long id) {
        return importJobMapper.toResponse(getOwned(currentUserService.getCurrentUserId(), id));
    }

    /**
     * Deletes every application this import created, then the import record itself. Applications are removed even if
     * they were edited or moved since. Companies the import created stay, because other applications may use them.
     */
    @Transactional
    public ImportUndoResponse undo(Long id) {
        Long userId = currentUserService.getCurrentUserId();
        getOwned(userId, id);
        int deleted = applicationRepository.deleteAllByImportJob(id, userId);
        importJobRepository.deleteById(id);
        return new ImportUndoResponse(deleted);
    }

    // ---- reading the file ----

    private ParsedImport parse(MultipartFile file, ImportFormat format) {
        ImportReader reader = format == ImportFormat.CSV ? csvReader : xlsxReader;
        try (InputStream in = file.getInputStream()) {
            return reader.read(in, properties.getMaxRows());
        } catch (IOException e) {
            throw new StorageException("Could not read the uploaded file", e);
        }
    }

    // The extension says what the user thinks the file is; the first bytes say what it is.
    private void checkContent(MultipartFile file, ImportFormat format) {
        byte[] header;
        try (InputStream raw = file.getInputStream();
                BufferedInputStream in = new BufferedInputStream(raw)) {
            header = in.readNBytes(DocumentFileType.HEADER_BYTES);
        } catch (IOException e) {
            throw new StorageException("Could not read the uploaded file", e);
        }
        // an .xlsx is a ZIP file, which DocumentFileType calls DOCX because a ZIP is all its first bytes can tell
        boolean isZip = DocumentFileType.detect(header)
                .filter(type -> type == DocumentFileType.DOCX)
                .isPresent();
        if (format == ImportFormat.XLSX && !isZip) {
            throw new BadRequestException(
                    "This is not an Excel (.xlsx) file. In Excel, use Save As and choose Excel Workbook.");
        }
        if (format == ImportFormat.CSV && (DocumentFileType.detect(header).isPresent() || containsNul(header))) {
            throw new BadRequestException("This looks like a binary file, not a CSV text file");
        }
    }

    private static boolean containsNul(byte[] bytes) {
        for (byte b : bytes) {
            if (b == 0) {
                return true;
            }
        }
        return false;
    }

    private static ImportFormat formatOf(String fileName) {
        String lower = fileName.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".csv")) {
            return ImportFormat.CSV;
        }
        if (lower.endsWith(".xlsx")) {
            return ImportFormat.XLSX;
        }
        if (lower.endsWith(".xls")) {
            throw new BadRequestException("Old .xls files are not supported. Save the file as .xlsx or .csv.");
        }
        throw new BadRequestException("Only .csv and .xlsx files can be imported");
    }

    private static String cleanFileName(String original) {
        String name = original == null ? "" : original;
        name = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
        name = name.replaceAll("[\\p{Cntrl}\\u2028\\u2029]+", "").strip();
        if (name.isEmpty()) {
            throw new BadRequestException("The file has no name");
        }
        return name;
    }

    private ImportJob getOwned(Long userId, Long id) {
        return importJobRepository
                .findByIdAndUser_Id(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Import not found"));
    }

    // ---- small helpers for one import run ----

    private enum Outcome {
        IMPORTED,
        SKIPPED,
        FAILED
    }

    private record RowResult(Outcome outcome, String message) {}

    private static final class Tally {
        private int imported;
        private int skipped;
        private int failed;
    }

    // keeps the first lines and says how many were left out
    private static final class Report {
        // the report is saved and sent with the list of imports, and its lines quote the file
        private static final int MAX_LINE_CHARACTERS = 1_000;
        private static final int MAX_CHARACTERS = 20_000;

        private final List<String> lines = new ArrayList<>();
        private int characters;
        private int left;

        void add(String line) {
            if (lines.size() >= MAX_REPORT_LINES || characters >= MAX_CHARACTERS) {
                left++;
                return;
            }
            String kept = line.length() > MAX_LINE_CHARACTERS ? line.substring(0, MAX_LINE_CHARACTERS) + "..." : line;
            lines.add(kept);
            characters += kept.length();
        }

        String text() {
            if (lines.isEmpty()) {
                return null;
            }
            String text = String.join("\n", lines);
            return left == 0 ? text : text + "\n... and " + left + " more";
        }
    }
}
