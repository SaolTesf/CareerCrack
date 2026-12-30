package com.careercrack.careercrack.repositories;

import com.careercrack.careercrack.models.Tag;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TagRepository extends JpaRepository<Tag, Long> {
    Optional<Tag> findByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCase(String name);

    // Adds the tag unless a tag with exactly this name exists. ON CONFLICT matters: when two requests add the same new
    // tag at the same moment, the loser of a plain INSERT gets an error, and in Postgres that error cancels the WHOLE
    // transaction, so the problem being saved would be lost with it. This statement just does nothing for the loser.
    @Modifying
    @Query(
            value = "insert into careercrack.tags (name) values (:name) on conflict (name) do nothing",
            nativeQuery = true)
    int insertIfAbsent(@Param("name") String name);
}
