package com.careercrack.careercrack.transfer;

import com.careercrack.careercrack.application.ActivityMapper;
import com.careercrack.careercrack.application.ApplicationActivityRepository;
import com.careercrack.careercrack.application.ApplicationMapper;
import com.careercrack.careercrack.application.JobApplicationRepository;
import com.careercrack.careercrack.application.dto.ActivityResponse;
import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.company.CompanyMapper;
import com.careercrack.careercrack.company.CompanyRepository;
import com.careercrack.careercrack.company.dto.CompanyResponse;
import com.careercrack.careercrack.contact.ContactMapper;
import com.careercrack.careercrack.contact.ContactRepository;
import com.careercrack.careercrack.contact.dto.ContactResponse;
import com.careercrack.careercrack.transfer.dto.BackupEntry;
import com.careercrack.careercrack.transfer.dto.BackupResponse;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Everything the user tracks, in one JSON document: companies, contacts, applications with their history, events, notes and documents' details. */
@Service
public class BackupService {

    // the shape of the backup file; raise it when the layout changes
    static final int BACKUP_VERSION = 1;

    private final JobApplicationRepository applicationRepository;
    private final ApplicationActivityRepository activityRepository;
    private final CompanyRepository companyRepository;
    private final ContactRepository contactRepository;
    private final ApplicationMapper applicationMapper;
    private final ActivityMapper activityMapper;
    private final CompanyMapper companyMapper;
    private final ContactMapper contactMapper;
    private final CurrentUserService currentUserService;

    public BackupService(
            JobApplicationRepository applicationRepository,
            ApplicationActivityRepository activityRepository,
            CompanyRepository companyRepository,
            ContactRepository contactRepository,
            ApplicationMapper applicationMapper,
            ActivityMapper activityMapper,
            CompanyMapper companyMapper,
            ContactMapper contactMapper,
            CurrentUserService currentUserService) {
        this.applicationRepository = applicationRepository;
        this.activityRepository = activityRepository;
        this.companyRepository = companyRepository;
        this.contactRepository = contactRepository;
        this.applicationMapper = applicationMapper;
        this.activityMapper = activityMapper;
        this.companyMapper = companyMapper;
        this.contactMapper = contactMapper;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public BackupResponse backup() {
        Long userId = currentUserService.getCurrentUserId();

        List<CompanyResponse> companies = companyRepository.findAllByUser_IdOrderByNameAsc(userId).stream()
                .map(companyMapper::toResponse)
                .toList();
        List<ContactResponse> contacts =
                contactRepository.findAllByUser_Id(userId, Pageable.unpaged()).getContent().stream()
                        .map(contactMapper::toResponse)
                        .sorted(Comparator.comparing(ContactResponse::getName, String.CASE_INSENSITIVE_ORDER))
                        .toList();

        // one query for every note, then split by application, so the backup does not ask once per application
        Map<Long, List<ActivityResponse>> activitiesByApplication =
                activityRepository.findAllByApplication_User_IdOrderByApplication_IdAscOccurredAtAsc(userId).stream()
                        .map(activityMapper::toResponse)
                        .collect(Collectors.groupingBy(ActivityResponse::getApplicationId));

        List<BackupEntry> applications =
                applicationRepository.findAllWithDetailsByUser_Id(userId, Sort.by("id")).stream()
                        .map(application -> new BackupEntry(
                                applicationMapper.toDetail(application),
                                activitiesByApplication.getOrDefault(application.getId(), List.of())))
                        .toList();

        return new BackupResponse(Instant.now(), BACKUP_VERSION, companies, contacts, applications);
    }
}
