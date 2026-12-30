package com.careercrack.careercrack.application;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * History rows are written through JobApplication.changeStatus(), never directly.
 * This repository only reads them: one application's timeline, and stage changes for the dashboard.
 */
public interface ApplicationStatusHistoryRepository extends JpaRepository<ApplicationStatusHistory, Long> {

    // oldest first
    @Query("""
            select h from ApplicationStatusHistory h
            where h.application.id = :applicationId and h.application.user.id = :userId
            order by h.changedAt, h.id
            """)
    List<ApplicationStatusHistory> findTimeline(
            @Param("applicationId") Long applicationId, @Param("userId") Long userId);
}
