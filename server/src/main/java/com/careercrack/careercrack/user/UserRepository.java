package com.careercrack.careercrack.user;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    // email addresses and usernames are unique whatever their capital letters, so they are compared that way too
    @Query("select u from User u where lower(u.username) = lower(:username)")
    User getUserByUsername(@Param("username") String username);

    @Query("select u from User u where lower(u.email) = lower(:email)")
    User getUserByEmail(@Param("email") String email);

    @Query("select count(u) > 0 from User u where lower(u.email) = lower(:email)")
    boolean existsByEmail(@Param("email") String email);

    @Query("select count(u) > 0 from User u where lower(u.email) = lower(:email) and u.id <> :id")
    boolean existsByEmailIgnoreCaseAndIdNot(@Param("email") String email, @Param("id") Long id);

    @Query("select count(u) > 0 from User u where lower(u.username) = lower(:username)")
    Boolean existsByUsername(@Param("username") String username);

    @Query("select u.tokenVersion from User u where u.id = :id")
    Optional<Integer> findTokenVersion(@Param("id") Long id);

    /**
     * Holds the account's row until the transaction ends. Waits for anything that is being attached to the account, and
     * lets nothing more be attached.
     */
    @Query(value = "select id from careercrack.users where id = :id for update", nativeQuery = true)
    Long lockById(@Param("id") Long id);

    /** Saves a new password and ends every login made with the old one, in one statement. */
    @Modifying(flushAutomatically = true)
    @Query("update User u set u.hashedPassword = :hash, u.tokenVersion = u.tokenVersion + 1, "
            + "u.updatedAt = instant where u.id = :id")
    void changePassword(@Param("id") Long id, @Param("hash") String hash);

    /** Ends every login made so far. One statement, so that two at once cannot lose a count. */
    @Modifying(flushAutomatically = true)
    @Query("update User u set u.tokenVersion = u.tokenVersion + 1 where u.id = :id")
    void raiseTokenVersion(@Param("id") Long id);
}
