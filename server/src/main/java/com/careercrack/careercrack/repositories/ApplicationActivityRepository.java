package com.careercrack.careercrack.repositories;

import com.careercrack.careercrack.models.ApplicationActivity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Activities have no user column, so ownership is checked through the application they belong to.
 * Every activity response shows its linked event's title, so the event comes back in the same query.
 */
public interface ApplicationActivityRepository extends JpaRepository<ApplicationActivity, Long> {

    @EntityGraph(attributePaths = "event")
    Optional<ApplicationActivity> findByIdAndApplication_User_Id(Long id, Long userId);

    // for routes like /applications/{applicationId}/activities/{id}
    @EntityGraph(attributePaths = "event")
    Optional<ApplicationActivity> findByIdAndApplication_IdAndApplication_User_Id(
            Long id, Long applicationId, Long userId);

    // pass a Pageable sorted by occurredAt descending to get the newest notes first
    @EntityGraph(attributePaths = "event")
    Page<ApplicationActivity> findAllByApplication_IdAndApplication_User_Id(
            Long applicationId, Long userId, Pageable pageable);

    // every note the user has written, grouped by application and oldest first within each: for the JSON backup
    @EntityGraph(attributePaths = {"application", "event"})
    List<ApplicationActivity> findAllByApplication_User_IdOrderByApplication_IdAscOccurredAtAsc(Long userId);
}
