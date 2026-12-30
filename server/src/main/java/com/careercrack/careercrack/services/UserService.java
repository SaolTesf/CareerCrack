package com.careercrack.careercrack.services;

import com.careercrack.careercrack.dtos.ChangePasswordRequest;
import com.careercrack.careercrack.dtos.UpdateUserRequest;
import com.careercrack.careercrack.dtos.UserResponse;
import com.careercrack.careercrack.exceptions.BadRequestException;
import com.careercrack.careercrack.exceptions.DuplicateResourceException;
import com.careercrack.careercrack.exceptions.ResourceNotFoundException;
import com.careercrack.careercrack.exceptions.SqlExceptionUtils;
import com.careercrack.careercrack.mappers.UserMapper;
import com.careercrack.careercrack.models.User;
import com.careercrack.careercrack.repositories.UserRepository;
import com.careercrack.careercrack.utils.Text;
import com.careercrack.careercrack.validation.PasswordRules;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class UserService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper userMapper;
    private final CurrentUserService currentUserService;
    private final JwtService jwtService;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            UserMapper userMapper,
            CurrentUserService currentUserService,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.userMapper = userMapper;
        this.currentUserService = currentUserService;
        this.jwtService = jwtService;
    }

    public List<UserResponse> getAllUsers() {
        return userMapper.toDto(userRepository.findAll());
    }

    public Optional<UserResponse> findById(Long id) {
        return userRepository.findById(id).map(userMapper::toDto);
    }

    public Optional<UserResponse> findByUserName(String username) {
        return Optional.ofNullable(userRepository.findByUsername(username)).map(userMapper::toDto);
    }

    public Optional<UserResponse> findByUserNameAndEmail(String username, String email) {
        return Optional.ofNullable(userRepository.findByUsernameAndEmail(username, email))
                .map(userMapper::toDto);
    }

    public Boolean existByEmail(String email) {
        return userRepository.existsByEmail(email);
    }

    public Boolean existByUsername(String username) {
        return userRepository.existsByUsername(username);
    }

    public UserResponse createUser(User user) {
        return userMapper.toDto(userRepository.save(user));
    }

    @Transactional
    public UserResponse updateProfile(Long id, UpdateUserRequest request) {
        requireSelf(id);
        User existingUser =
                userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String email = Text.lowerCase(request.email().trim());
        if (!existingUser.getEmail().equalsIgnoreCase(email)
                && (userRepository.existsByEmailIgnoreCaseAndIdNot(email, id) || isAnotherUsersName(email, id))) {
            throw emailConflict();
        }

        existingUser.setFirstName(request.firstName().trim());
        existingUser.setLastName(request.lastName().trim());
        existingUser.setEmail(email);
        try {
            return userMapper.toDto(userRepository.saveAndFlush(existingUser));
        } catch (DataIntegrityViolationException exception) {
            List<Throwable> causes = SqlExceptionUtils.causesOf(exception);
            SQLException sqlException = SqlExceptionUtils.findSqlException(causes);
            String constraintName = SqlExceptionUtils.findConstraintName(causes);
            if (isEmailUniqueViolation(sqlException, constraintName)) {
                log.warn(
                        "Data integrity violation: SQLState={}, constraint={}, driverMessage={}",
                        sqlException.getSQLState(),
                        constraintName,
                        sqlException.getMessage());
                throw emailConflict();
            }
            throw exception;
        }
    }

    /** Ends every earlier login, and returns a new token so that the device making the change stays signed in. */
    @Transactional
    public String changePassword(ChangePasswordRequest request) {
        User user = currentUserService.getCurrentUser();
        if (!passwordEncoder.matches(request.currentPassword(), user.getHashedPassword())) {
            throw new BadRequestException(
                    "Current password is incorrect", Map.of("currentPassword", "Current password is incorrect"));
        }
        if (request.newPassword().length() < PasswordRules.MIN_LENGTH) {
            throw new BadRequestException(
                    "Password must be at least 8 characters",
                    Map.of("newPassword", "Password must be at least 8 characters"));
        }
        if (passwordEncoder.matches(request.newPassword(), user.getHashedPassword())) {
            throw new BadRequestException(
                    "New password must differ from the current password",
                    Map.of("newPassword", "New password must differ from the current password"));
        }
        userRepository.changePassword(user.getId(), passwordEncoder.encode(request.newPassword()));
        return jwtService.generateToken(
                user.getId(), userRepository.findTokenVersion(user.getId()).orElseThrow());
    }

    @Transactional
    public void deleteUser(Long id) {
        requireSelf(id);
        userRepository.deleteById(id);
    }

    @Transactional(readOnly = true)
    public Optional<UserResponse> findSelfById(Long id) {
        requireSelf(id);
        return userRepository.findById(id).map(userMapper::toDto);
    }

    private void requireSelf(Long id) {
        if (!id.equals(currentUserService.getCurrentUserId())) {
            throw new ResourceNotFoundException("User not found");
        }
    }

    // an older username may look like an address, and an address always means its owner
    private boolean isAnotherUsersName(String email, Long id) {
        User named = userRepository.getUserByUsername(email);
        return named != null && !named.getId().equals(id);
    }

    private DuplicateResourceException emailConflict() {
        return new DuplicateResourceException("Email is already in use", Map.of("email", "Email is already in use"));
    }

    private static boolean isEmailUniqueViolation(SQLException sqlException, String constraintName) {
        return sqlException != null
                && "23505".equals(sqlException.getSQLState())
                && (constraintName == null
                        || "users_email_key".equals(constraintName)
                        || "users_email_lower_key".equals(constraintName));
    }
}
