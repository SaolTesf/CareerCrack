package com.careercrack.careercrack.problem;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ProblemTagRepository extends JpaRepository<ProblemTag, ProblemTagId> {
    Boolean existsByProblem_IdAndTag_Id(Long problemId, Long tagId);

    void deleteByProblem_Id(Long problemId);
}
