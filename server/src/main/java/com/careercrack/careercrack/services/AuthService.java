package com.careercrack.careercrack.services;

import com.careercrack.careercrack.controllers.AuthController;
import com.careercrack.careercrack.dtos.UserResponse;
import com.careercrack.careercrack.exceptions.InvalidCredentialsException;
import com.careercrack.careercrack.models.User;
import com.careercrack.careercrack.repositories.UserRepository;
import com.careercrack.careercrack.exceptions.DuplicateResourceException;
import com.careercrack.careercrack.mappers.UserMapper;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final UserService userService;
    private final EmailService emailService;
    private final UserMapper userMapper;
    private final JwtService jwtService;
    private final CurrentUserService currentUserService;

    public AuthService(UserRepository userRepository, BCryptPasswordEncoder passwordEncoder, UserService userService, EmailService emailService, UserMapper userMapper,
                       JwtService jwtService, CurrentUserService currentUserService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.userService = userService;
        this.emailService = emailService;
        this.userMapper = userMapper;
        this.jwtService = jwtService;
        this.currentUserService = currentUserService;
    }

    public AuthController.AuthResponse login(String identifier, String password) {
        User user = emailService.isEmail(identifier)
                ? userRepository.getUserByEmail(identifier)
                : userRepository.getUserByUsername(identifier);
        if(user == null || !passwordEncoder.matches(password, user.getHashedPassword())) {
            throw new InvalidCredentialsException("Username/Email or password was incorrect");
        }
        // the version comes from the same read as the password, so a login with a password that is being replaced
        // gets a token that is already out of date
        return new AuthController.AuthResponse(token(user), userMapper.toDto(user));
    }

    public AuthController.AuthResponse register(AuthController.RegisterRequest request) {
        if (userService.existByEmail(request.getEmail())) {
            throw new DuplicateResourceException("Email is already in use");
        }
        if (userService.existByUsername(request.getUsername())) {
            throw new DuplicateResourceException("Username is already taken");
        }

        User user = new User();
        user.setFirstName(request.getFirstName());
        user.setLastName(request.getLastName());
        user.setUsername(request.getUsername());
        user.setEmail(request.getEmail());
        user.setHashedPassword(passwordEncoder.encode(request.getPlainPassword()));
        UserResponse created = userService.createUser(user);
        return new AuthController.AuthResponse(token(user), created);
    }

    /** Ends every login of the current user, on all devices. */
    @Transactional
    public void logout() {
        userRepository.raiseTokenVersion(currentUserService.getCurrentUserId());
    }

    private String token(User user) {
        return jwtService.generateToken(user.getId(), user.getTokenVersion());
    }
}
