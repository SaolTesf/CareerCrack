package com.careercrack.careercrack.repositories;

import com.careercrack.careercrack.models.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    User findByUsername(String username);
    User findByUsernameAndEmail(String username, String email);

    User getUserByUsername(String username);
    User getUserByEmail(String email);
    boolean existsByEmail(String email);
    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    Boolean existsByUsername(String username);

    @Query("select u.tokenVersion from User u where u.id = :id")
    Optional<Integer> findTokenVersion(@Param("id") Long id);

    /** Saves a new password and ends every login made with the old one, in one statement. */
    @Modifying(flushAutomatically = true)
    @Query("update User u set u.hashedPassword = :hash, u.tokenVersion = u.tokenVersion + 1, "
            + "u.updatedAt = local datetime where u.id = :id")
    void changePassword(@Param("id") Long id, @Param("hash") String hash);

    /** Ends every login made so far. One statement, so that two at once cannot lose a count. */
    @Modifying(flushAutomatically = true)
    @Query("update User u set u.tokenVersion = u.tokenVersion + 1 where u.id = :id")
    void raiseTokenVersion(@Param("id") Long id);
}
