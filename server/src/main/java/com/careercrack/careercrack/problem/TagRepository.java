package com.careercrack.careercrack.problem;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TagRepository extends JpaRepository<Tag, Long> {

    // the standard tag of this name, or else the user's own: never one that somebody else typed
    @Query("""
            select t from Tag t
            where lower(t.name) = lower(:name) and (t.isDefault = true or t.userId = :userId)
            order by t.isDefault desc, t.id
            """)
    List<Tag> findUsable(@Param("name") String name, @Param("userId") Long userId);

    // the standard tags and those on the user's own problems
    @Query("""
            select t from Tag t
            where t.isDefault = true
               or t.id in (select used.id from Problem p join p.tags used where p.user.id = :userId)
            order by t.id
            """)
    List<Tag> findVisibleTo(@Param("userId") Long userId);

    // Adds the tag unless the user already has one with exactly this name. ON CONFLICT matters: when two requests add
    // the same new tag at the same moment, the loser of a plain INSERT gets an error, and in Postgres that error
    // cancels the WHOLE transaction, so the problem being saved would be lost with it. This statement does nothing
    // for the loser.
    @Modifying
    @Query(value = """
                    insert into careercrack.tags (name, user_id) values (:name, :userId)
                    on conflict (user_id, name) where user_id is not null do nothing
                    """, nativeQuery = true)
    int insertIfAbsent(@Param("name") String name, @Param("userId") Long userId);
}
