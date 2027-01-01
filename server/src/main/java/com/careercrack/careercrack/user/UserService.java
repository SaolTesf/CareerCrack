package com.careercrack.careercrack.user;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.auth.JwtService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.DuplicateResourceException;
import com.careercrack.careercrack.common.PasswordRules;
import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.common.SqlExceptionUtils;
import com.careercrack.careercrack.common.Text;
import com.careercrack.careercrack.document.DocumentService;
import com.careercrack.careercrack.user.dto.ChangePasswordRequest;
import com.careercrack.careercrack.user.dto.UpdateUserRequest;
import com.careercrack.careercrack.user.dto.UserResponse;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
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
    private final DocumentService documentService;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            UserMapper userMapper,
            CurrentUserService currentUserService,
            JwtService jwtService,
            DocumentService documentService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.userMapper = userMapper;
        this.currentUserService = currentUserService;
        this.jwtService = jwtService;
        this.documentService = documentService;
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
        User existingUser = existing(id);
        String email = Text.lowerCase(request.email().trim());
        if (!existingUser.getEmail().equalsIgnoreCase(email)) {
            // the address signs the account in, so changing it takes the password
            requirePasswordForNewAddress(existingUser, request.currentPassword());
            if (userRepository.existsByEmailIgnoreCaseAndIdNot(email, id) || isAnotherUsersName(email, id)) {
                throw emailConflict();
            }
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
                        "Data integrity violation: SQLState={}, constraint={}",
                        sqlException.getSQLState(),
                        constraintName);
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
            throw currentPasswordError("Current password is incorrect");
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

    /**
     * Deletes the signed-in account with everything in it, uploaded files included. There is no way back, so it asks for
     * the password again.
     */
    @Transactional
    public void deleteAccount(String password) {
        User user = currentUserService.getCurrentUser();
        if (!passwordEncoder.matches(password, user.getHashedPassword())) {
            throw new BadRequestException("Password is incorrect", Map.of("password", "Password is incorrect"));
        }
        // first, so that a file being uploaded right now is saved and listed, or never saved at all
        userRepository.lockById(user.getId());
        documentService.deleteFilesAfterCommit(user.getId());
        userRepository.delete(user);
    }

    @Transactional(readOnly = true)
    public UserResponse findSelfById(Long id) {
        requireSelf(id);
        return userMapper.toDto(existing(id));
    }

    private User existing(Long id) {
        return userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private void requireSelf(Long id) {
        if (!id.equals(currentUserService.getCurrentUserId())) {
            throw new ResourceNotFoundException("User not found");
        }
    }

    private void requirePasswordForNewAddress(User user, String password) {
        if (password == null || password.isEmpty()) {
            throw currentPasswordError("Enter your password to change your email address");
        }
        if (!passwordEncoder.matches(password, user.getHashedPassword())) {
            throw currentPasswordError("Current password is incorrect");
        }
    }

    private BadRequestException currentPasswordError(String message) {
        return new BadRequestException(message, Map.of("currentPassword", message));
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
