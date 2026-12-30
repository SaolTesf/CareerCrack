package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.dtos.CreateProblemRequest;
import com.careercrack.careercrack.dtos.ProblemResponse;
import com.careercrack.careercrack.dtos.UpdateProblemRequest;
import com.careercrack.careercrack.exceptions.ResourceNotFoundException;
import com.careercrack.careercrack.services.ProblemService;
import com.careercrack.careercrack.utils.PageRequests;
import jakarta.validation.Valid;
import java.util.Set;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequestMapping("/api/problems")
public class ProblemController {

    // The only fields a client may sort by. Anything else is a 400, instead of a 500 or a sort by a field
    // (for example user.hashedPassword) that was never meant to be offered.
    private static final Set<String> SORT_FIELDS =
            Set.of("id", "title", "difficulty", "status", "createdAt", "updatedAt");

    private final ProblemService problemService;

    public ProblemController(ProblemService problemService) {
        this.problemService = problemService;
    }

    // The logged-in user's problems only. Source for the paging:
    // https://www.geeksforgeeks.org/advance-java/pagination-and-sorting-with-spring-data-jpa/
    @GetMapping
    public ResponseEntity<Page<ProblemResponse>> getAllProblems(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "true") boolean ascending) {
        // size is capped at 100, so ?size=1000000 cannot make the server load the whole table
        Pageable pageable = PageRequests.of(page, size, sortBy, ascending, SORT_FIELDS);
        log.info("Retrieving {} problems for page {}, sorting by {} and ascending {}", size, page, sortBy, ascending);
        return ResponseEntity.ok(problemService.getAllProblems(pageable));
    }

    // Someone else's problem is a 404, exactly like one that does not exist, so ids cannot be probed
    @GetMapping("/{id}")
    public ResponseEntity<ProblemResponse> getProblemById(@PathVariable Long id) {
        log.info("Retrieving problem with id {}", id);
        return ResponseEntity.ok(
                problemService.findById(id).orElseThrow(() -> new ResourceNotFoundException("Problem not found")));
    }

    @PostMapping
    public ResponseEntity<ProblemResponse> createProblem(
            @Valid @RequestBody CreateProblemRequest createProblemRequest) {
        ProblemResponse newProblem = problemService.createProblem(createProblemRequest);
        log.info("Created problem with id {}", newProblem.getId());
        return new ResponseEntity<>(newProblem, HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ProblemResponse> updateProblem(
            @PathVariable Long id, @Valid @RequestBody UpdateProblemRequest updateProblemRequest) {
        ProblemResponse updatedProblem = problemService.updateProblem(id, updateProblemRequest);
        log.info("Updated Problem with ID {}", updatedProblem.getId());
        return ResponseEntity.ok(updatedProblem);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteProblem(@PathVariable Long id) {
        // false means "not found or not yours": a 404, not the 400 this used to be
        if (!problemService.deleteProblem(id)) {
            throw new ResourceNotFoundException("Problem not found");
        }
        log.info("Deleted Problem with ID {}", id);
        return ResponseEntity.noContent().build();
    }

    // DELETE /api/problems/{problemId}/tags?name=arrays: takes the tag off this problem, the tag itself stays
    @DeleteMapping("/{problemId}/tags")
    public ResponseEntity<ProblemResponse> deleteProblemTag(@PathVariable Long problemId, @RequestParam String name) {
        log.info("Removing tag '{}' from problem {}", name, problemId);
        return ResponseEntity.ok(problemService.deleteProblemTag(problemId, name));
    }
}
