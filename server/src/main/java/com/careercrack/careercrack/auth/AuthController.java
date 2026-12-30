package com.careercrack.careercrack.auth;

import com.careercrack.careercrack.auth.dto.AuthResponse;
import com.careercrack.careercrack.auth.dto.LoginRequest;
import com.careercrack.careercrack.auth.dto.RegisterRequest;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private static final Logger logger = LoggerFactory.getLogger(AuthController.class);

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request.getIdentifier(), request.getPassword());
        logger.info("User {} logged in successfully", request.getIdentifier());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response =
                authService.register(request); // throws an error that will be caught so no need for null check here
        logger.info(
                "User {} created successfully. Initiating Login",
                response.getUser().getUsername());
        return ResponseEntity.ok(response);
    }

    /** Needs a token. Ends every login of that user, on all devices. */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        authService.logout();
        return ResponseEntity.noContent().build();
    }
}
