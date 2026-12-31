package com.careercrack.careercrack.problem;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TagRepository extends JpaRepository<Tag, Long> {
    Optional<Tag> findByNameIgnoreCase(String name);

    // the standard tags and those on the user's own problems: what somebody else typed stays theirs
    @Query("""
            select t from Tag t
            where t.isDefault = true
               or t.id in (select used.id from Problem p join p.tags used where p.user.id = :userId)
            order by t.id
            """)
    List<Tag> findVisibleTo(@Param("userId") Long userId);

    // Adds the tag unless a tag with exactly this name exists. ON CONFLICT matters: when two requests add the same new
    // tag at the same moment, the loser of a plain INSERT gets an error, and in Postgres that error cancels the WHOLE
    // transaction, so the problem being saved would be lost with it. This statement just does nothing for the loser.
    @Modifying
    @Query(
            value = "insert into careercrack.tags (name) values (:name) on conflict (name) do nothing",
            nativeQuery = true)
    int insertIfAbsent(@Param("name") String name);
}
