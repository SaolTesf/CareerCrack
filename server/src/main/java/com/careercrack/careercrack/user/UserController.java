// UserController.java
package com.careercrack.careercrack.user;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.auth.dto.TokenResponse;
import com.careercrack.careercrack.common.RateLimiter;
import com.careercrack.careercrack.user.dto.ChangePasswordRequest;
import com.careercrack.careercrack.user.dto.DeleteAccountRequest;
import com.careercrack.careercrack.user.dto.UpdateUserRequest;
import com.careercrack.careercrack.user.dto.UserResponse;
import jakarta.validation.Valid;
import java.time.Duration;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService userService;
    private final RateLimiter rateLimiter;
    private final CurrentUserService currentUserService;

    public UserController(UserService userService, RateLimiter rateLimiter, CurrentUserService currentUserService) {
        this.userService = userService;
        this.rateLimiter = rateLimiter;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserResponse> getUserById(@PathVariable Long id) {
        return ResponseEntity.ok(userService.findSelfById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<UserResponse> updateUser(
            @PathVariable Long id, @Valid @RequestBody UpdateUserRequest request) {
        // a request that brings a password is a try at it, and is counted like the others
        if (request.currentPassword() != null && !request.currentPassword().isEmpty()) {
            countPasswordAttempt(currentUserService.getCurrentUserId());
        }
        UserResponse updatedUser = userService.updateProfile(id, request);
        log.info("Updating user with ID: {}", id);
        return ResponseEntity.ok(updatedUser);
    }

    @PutMapping("/me/password")
    public ResponseEntity<TokenResponse> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        countPasswordAttempt(currentUserService.getCurrentUserId());
        return ResponseEntity.ok(new TokenResponse(userService.changePassword(request)));
    }

    // a POST, because some proxies drop the body of a DELETE request
    @PostMapping("/me/delete")
    public ResponseEntity<Void> deleteAccount(@Valid @RequestBody DeleteAccountRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        countPasswordAttempt(userId);
        userService.deleteAccount(request.password());
        log.info("Deleted user with ID: {}", userId);
        return ResponseEntity.noContent().build();
    }

    // both check the password, so guessing with a stolen token has to be slow too. One count for the two together
    private void countPasswordAttempt(Long userId) {
        rateLimiter.attempt("password:" + userId, 10, Duration.ofMinutes(15));
    }
}
