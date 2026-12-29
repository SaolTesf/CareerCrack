package com.careercrack.careercrack.repositories;


import com.careercrack.careercrack.enums.Category;
import com.careercrack.careercrack.models.ProblemCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ProblemCategoryRepository extends JpaRepository<ProblemCategory, Long> {

    Optional<ProblemCategory> findProblemCategoryByName(Category name);

    Optional<ProblemCategory> findByName(Category name);
}