// UserController.java
package com.careercrack.careercrack.controllers;

import com.careercrack.careercrack.dtos.UserResponse;
import com.careercrack.careercrack.dtos.ChangePasswordRequest;
import com.careercrack.careercrack.dtos.TokenResponse;
import com.careercrack.careercrack.dtos.UpdateUserRequest;
import com.careercrack.careercrack.services.CurrentUserService;
import com.careercrack.careercrack.services.RateLimiter;
import com.careercrack.careercrack.services.UserService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

import java.time.Duration;
import java.util.Optional;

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
        Optional<UserResponse> user = userService.findSelfById(id);
        log.info("Fetching user with ID: {}", id);
        return user.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/email-check/{email}")
    public ResponseEntity<Boolean> existsByEmail(@PathVariable String email) {
        Boolean exists = userService.existByEmail(email);
        log.info("Email existence check for {}: {}", email, exists);
        return ResponseEntity.ok(exists);
    }

    @GetMapping("/username-check/{username}")
    public ResponseEntity<Boolean> existByUsername(@PathVariable String username) {
        Boolean exist = userService.existByUsername(username);
        log.info("Username existence check for {}: {}", username, exist);
        return ResponseEntity.ok(exist);
    }

    @PutMapping("/{id}")
    public ResponseEntity<UserResponse> updateUser(@PathVariable Long id,
                                                   @Valid @RequestBody UpdateUserRequest request) {
        UserResponse updatedUser = userService.updateProfile(id, request);
        log.info("Updating user with ID: {}", id);
        return ResponseEntity.ok(updatedUser);
    }

    @PutMapping("/me/password")
    public ResponseEntity<TokenResponse> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        // it checks a password, so guessing with a stolen token has to be slow too
        rateLimiter.attempt("password:" + currentUserService.getCurrentUserId(), 10, Duration.ofMinutes(15));
        return ResponseEntity.ok(new TokenResponse(userService.changePassword(request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id) {
        if (userService.findSelfById(id).isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        userService.deleteUser(id);
        log.info("Deleted user with ID: {}", id);
        return ResponseEntity.ok().build();
    }
}