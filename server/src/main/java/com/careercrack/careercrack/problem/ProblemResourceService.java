package com.careercrack.careercrack.problem;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.problem.dto.CreateProblemResourceRequest;
import com.careercrack.careercrack.problem.dto.ProblemResourceResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProblemResourceService {
    private final ProblemResourceRepository problemResourceRepository;
    private final ProblemResourceMapper problemResourceMapper;
    private final ProblemRepository problemRepository;
    private final CurrentUserService currentUserService;

    public ProblemResourceService(
            ProblemResourceRepository problemResourceRepository,
            ProblemResourceMapper problemResourceMapper,
            ProblemRepository problemRepository,
            CurrentUserService currentUserService) {
        this.problemResourceRepository = problemResourceRepository;
        this.problemResourceMapper = problemResourceMapper;
        this.problemRepository = problemRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional
    public ProblemResourceResponse createProblemResource(CreateProblemResourceRequest createProblemResourceRequest) {
        com.careercrack.careercrack.problem.Problem problem = problemRepository
                .findByIdAndUser_Id(createProblemResourceRequest.getProblemId(), currentUserService.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Problem not found"));
        ProblemResource newProblemResource = new ProblemResource();
        newProblemResource.setProblem(problem);
        newProblemResource.setProblemId(createProblemResourceRequest.getProblemId());
        newProblemResource.setResourceType(createProblemResourceRequest.getResourceType());
        newProblemResource.setUrl(createProblemResourceRequest.getUrl());
        newProblemResource.setDescription(createProblemResourceRequest.getDescription());

        ProblemResource savedProblemResource = problemResourceRepository.save(newProblemResource);
        return problemResourceMapper.toDto(savedProblemResource);
    }
}
