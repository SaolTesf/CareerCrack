package com.careercrack.careercrack.problem;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProblemCategoryRepository extends JpaRepository<ProblemCategory, Long> {

    Optional<ProblemCategory> findProblemCategoryByName(Category name);

    Optional<ProblemCategory> findByName(Category name);
}
