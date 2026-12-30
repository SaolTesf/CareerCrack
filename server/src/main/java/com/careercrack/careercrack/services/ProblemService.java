package com.careercrack.careercrack.services;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.common.Text;
import com.careercrack.careercrack.dtos.CreateProblemRequest;
import com.careercrack.careercrack.dtos.ProblemResponse;
import com.careercrack.careercrack.dtos.UpdateProblemRequest;
import com.careercrack.careercrack.enums.Status;
import com.careercrack.careercrack.mappers.ProblemMapper;
import com.careercrack.careercrack.models.Problem;
import com.careercrack.careercrack.models.ProblemCategory;
import com.careercrack.careercrack.repositories.ProblemCategoryRepository;
import com.careercrack.careercrack.repositories.ProblemRepository;
import com.careercrack.careercrack.user.User;
import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProblemService {
    private static final Status DEFAULT_STATUS = Status.values()[0];

    private final ProblemRepository problemRepository;
    private final ProblemCategoryRepository problemCategoryRepository;
    private final ProblemMapper problemMapper;
    private final CurrentUserService currentUserService;
    private final TagService tagService;

    public ProblemService(
            ProblemRepository problemRepository,
            ProblemCategoryRepository problemCategoryRepository,
            ProblemMapper problemMapper,
            CurrentUserService currentUserService,
            TagService tagService) {
        this.problemRepository = problemRepository;
        this.problemCategoryRepository = problemCategoryRepository;
        this.problemMapper = problemMapper;
        this.currentUserService = currentUserService;
        this.tagService = tagService;
    }

    @Transactional(readOnly = true)
    public Page<ProblemResponse> getAllProblems(Pageable pageable) {
        Long userId = currentUserService.getCurrentUserId();
        return problemRepository.findAllByUserId(userId, pageable).map(problemMapper::toDto);
    }

    @Transactional(readOnly = true)
    public Optional<ProblemResponse> findById(Long id) {
        return problemRepository
                .findByIdAndUser_Id(id, currentUserService.getCurrentUserId())
                .map(problemMapper::toDto);
    }

    @Transactional
    public ProblemResponse createProblem(CreateProblemRequest request) {
        User user = currentUserService.getCurrentUser();
        ProblemCategory category = problemCategoryRepository
                .findById(request.getCategoryId())
                .orElseThrow(() -> new BadRequestException("Category not found"));

        Problem problem = new Problem();
        problem.setUser(user);
        problem.setProblemCategory(category);
        problem.setTitle(cleanTitle(request.getTitle()));
        problem.setExternalLink(Text.trimToNull(request.getExternalLink()));
        problem.setDifficulty(Text.trimToNull(request.getDifficulty()));
        Status status = parseStatus(request.getStatus());
        problem.setStatus(status != null ? status : DEFAULT_STATUS);
        problem.setDescription(Text.trimToNull(request.getDescription()));
        problem.setSolution(Text.trimToNull(request.getSolution()));
        applyCode(problem, request.getCode(), request.getCodeLanguage());
        problem.setTags(tagService.resolve(request.getTags()));
        return problemMapper.toDto(problemRepository.save(problem));
    }

    @Transactional
    public ProblemResponse updateProblem(Long id, UpdateProblemRequest request) {
        Problem problem = problemRepository
                .findByIdAndUser_Id(id, currentUserService.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Problem not found"));

        if (request.getTitle() != null) problem.setTitle(cleanTitle(request.getTitle()));
        if (request.getExternalLink() != null) problem.setExternalLink(Text.trimToNull(request.getExternalLink()));
        if (request.getDifficulty() != null) problem.setDifficulty(Text.trimToNull(request.getDifficulty()));
        if (request.getStatus() != null) problem.setStatus(parseStatus(request.getStatus()));
        if (request.getDescription() != null) problem.setDescription(Text.trimToNull(request.getDescription()));
        if (request.getSolution() != null) problem.setSolution(Text.trimToNull(request.getSolution()));
        applyCode(problem, request.getCode(), request.getCodeLanguage());
        if (request.getCategory() != null) {
            problem.setProblemCategory(problemCategoryRepository
                    .findProblemCategoryByName(request.getCategory())
                    .orElseThrow(() -> new BadRequestException("Category not found")));
        }
        if (request.getTags() != null) {
            problem.getTags().clear();
            problem.getTags().addAll(tagService.resolve(request.getTags()));
        }
        return problemMapper.toDto(problem);
    }

    @Transactional
    public boolean deleteProblem(Long id) {
        Optional<Problem> problem = problemRepository.findByIdAndUser_Id(id, currentUserService.getCurrentUserId());
        problem.ifPresent(problemRepository::delete);
        return problem.isPresent();
    }

    @Transactional
    public ProblemResponse deleteProblemTag(Long problemId, String tagName) {
        Problem problem = problemRepository
                .findByIdAndUser_Id(problemId, currentUserService.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Problem not found"));
        String wanted = tagName == null ? "" : tagName.strip();
        boolean removed = problem.getTags().removeIf(tag -> tag.getName().equalsIgnoreCase(wanted));
        if (!removed) {
            throw new ResourceNotFoundException("The problem does not have the tag '" + wanted + "'");
        }
        problemRepository.saveAndFlush(problem);
        return problemMapper.toDto(problem);
    }

    private static String cleanTitle(String title) {
        String cleaned = title == null ? "" : title.strip();
        if (cleaned.length() < 5) throw new BadRequestException("Title must be at least 5 characters");
        return cleaned;
    }

    /**
     * Applies the parts that were sent (not null). The code is stored exactly as typed: trimming it would remove the
     * first line's indentation. Blank code clears the language too.
     */
    private static void applyCode(Problem problem, String code, String language) {
        if (code != null) problem.setCode(code);
        if (language != null) problem.setCodeLanguage(language);

        if (problem.getCode() == null || problem.getCode().isBlank()) {
            problem.setCode(null);
            problem.setCodeLanguage(null);
        } else if (problem.getCodeLanguage() == null
                || problem.getCodeLanguage().isBlank()) {
            throw new BadRequestException("Choose a language for the code");
        }
    }

    private static Status parseStatus(String text) {
        if (text == null || text.isBlank()) return null;
        try {
            return Status.valueOf(text.strip().toUpperCase(Locale.ROOT).replace(' ', '_'));
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Unknown status '" + text + "'. Use one of: "
                    + Arrays.stream(Status.values()).map(Enum::name).collect(Collectors.joining(", ")));
        }
    }
}
