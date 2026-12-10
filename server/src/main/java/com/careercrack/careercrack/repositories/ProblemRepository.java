package com.careercrack.careercrack.repositories;

import com.careercrack.careercrack.models.Problem;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ProblemRepository extends JpaRepository<Problem, Long> {

    /*
     * An @EntityGraph says which related data to load together with a Problem, in one query, so building a response
     * does not need one more query per row (the N+1 problem).
     */

    // ---- the queries to use: every one of them is limited to one user ----

    // One problem of this user, with everything a response needs. Someone else's problem is simply not found.
    @EntityGraph(attributePaths = {"user", "problemCategory", "tags"})
    Optional<Problem> findByIdAndUser_Id(Long id, Long userId);

    // A page of this user's problems.
    // The tags are deliberately not in this graph: fetching a collection together with paging makes Hibernate load
    // EVERY row and cut the page out in memory (it logs HHH90003004 when it does). With
    // hibernate.default_batch_fetch_size set, the tags of one page load in a single extra query instead.
    @EntityGraph(attributePaths = {"user", "problemCategory"})
    Page<Problem> findAllByUserId(Long userId, Pageable pageable);

    // for checks that only need a yes or no, such as adding a resource to a problem
    boolean existsByIdAndUser_Id(Long id, Long userId);

}