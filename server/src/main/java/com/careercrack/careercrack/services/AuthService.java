package com.careercrack.careercrack.services;

import com.careercrack.careercrack.common.DuplicateResourceException;
import com.careercrack.careercrack.common.InvalidCredentialsException;
import com.careercrack.careercrack.common.RateLimiter;
import com.careercrack.careercrack.common.Text;
import com.careercrack.careercrack.config.UserDetailsServiceImpl;
import com.careercrack.careercrack.controllers.AuthController;
import com.careercrack.careercrack.dtos.UserResponse;
import com.careercrack.careercrack.mappers.UserMapper;
import com.careercrack.careercrack.models.User;
import com.careercrack.careercrack.repositories.UserRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
public class AuthService {
    private static final int LOGIN_ATTEMPTS = 10;
    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(15);

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final UserService userService;
    private final AuthenticationManager authenticationManager;
    private final UserDetailsServiceImpl userDetailsService;
    private final UserMapper userMapper;
    private final JwtService jwtService;
    private final CurrentUserService currentUserService;
    private final RateLimiter rateLimiter;

    public AuthService(
            UserRepository userRepository,
            BCryptPasswordEncoder passwordEncoder,
            UserService userService,
            AuthenticationManager authenticationManager,
            UserDetailsServiceImpl userDetailsService,
            UserMapper userMapper,
            JwtService jwtService,
            CurrentUserService currentUserService,
            RateLimiter rateLimiter) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.userService = userService;
        this.authenticationManager = authenticationManager;
        this.userDetailsService = userDetailsService;
        this.userMapper = userMapper;
        this.jwtService = jwtService;
        this.currentUserService = currentUserService;
        this.rateLimiter = rateLimiter;
    }

    public AuthController.AuthResponse login(String identifier, String password) {
        // only to know whose count to use, and whom to name in the log
        Optional<User> known = userDetailsService.find(identifier);
        String typed = loginBucket("login:", identifier);
        // before the password is checked, which is the expensive part
        rateLimiter.attempt(typed, LOGIN_ATTEMPTS, LOGIN_WINDOW);
        // an account has a count of its own too, or its name and its email address would each allow that many.
        // An unknown name has a second count as well, so that both take the same work
        String account = known.map(user -> "login:user:" + user.getId())
                .orElseGet(() -> loginBucket("login:unknown:", identifier));
        rateLimiter.attempt(account, LOGIN_ATTEMPTS, LOGIN_WINDOW);

        User user;
        try {
            // Spring's check hashes a password even for a name it does not know
            Authentication login =
                    authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(identifier, password));
            user = ((UserDetailsServiceImpl.Account) login.getPrincipal()).user();
        } catch (BadCredentialsException e) {
            // never the typed text, which may be somebody's password
            log.warn(
                    "Failed login for user {}",
                    known.map(found -> found.getId().toString()).orElse("unknown"));
            throw new InvalidCredentialsException("Username/Email or password was incorrect");
        }
        rateLimiter.reset(typed);
        rateLimiter.reset(account);
        // the version comes from the same read as the password, so a login with a password that is being replaced
        // gets a token that is already out of date
        return new AuthController.AuthResponse(token(user), userMapper.toDto(user));
    }

    public AuthController.AuthResponse register(AuthController.RegisterRequest request) {
        // an older username may look like an address, and an address always means its owner, so that one is taken too
        if (userService.existByEmail(request.getEmail()) || userService.existByUsername(request.getEmail())) {
            throw new DuplicateResourceException("Email is already in use");
        }
        if (userService.existByUsername(request.getUsername())) {
            throw new DuplicateResourceException("Username is already taken");
        }

        User user = new User();
        user.setFirstName(request.getFirstName());
        user.setLastName(request.getLastName());
        user.setUsername(request.getUsername());
        user.setEmail(Text.lowerCase(request.getEmail()));
        user.setHashedPassword(passwordEncoder.encode(request.getPlainPassword()));
        UserResponse created = userService.createUser(user);
        return new AuthController.AuthResponse(token(user), created);
    }

    /** Ends every login of the current user, on all devices. */
    @Transactional
    public void logout() {
        userRepository.raiseTokenVersion(currentUserService.getCurrentUserId());
    }

    // counted for each name or email that is typed, and kept as a hash: people type passwords into the wrong box
    private static String loginBucket(String prefix, String identifier) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256")
                    .digest(Text.lowerCase(identifier).getBytes(StandardCharsets.UTF_8));
            return prefix + HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Every Java platform has SHA-256", e);
        }
    }

    private String token(User user) {
        return jwtService.generateToken(user.getId(), user.getTokenVersion());
    }
}
