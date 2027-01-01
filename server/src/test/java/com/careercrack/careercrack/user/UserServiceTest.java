package com.careercrack.careercrack.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.careercrack.careercrack.auth.CurrentUserService;
import com.careercrack.careercrack.auth.JwtService;
import com.careercrack.careercrack.common.BadRequestException;
import com.careercrack.careercrack.common.DuplicateResourceException;
import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.document.DocumentService;
import com.careercrack.careercrack.user.dto.ChangePasswordRequest;
import com.careercrack.careercrack.user.dto.UpdateUserRequest;
import com.careercrack.careercrack.user.dto.UserResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.sql.SQLException;
import java.util.Map;
import java.util.Optional;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@ExtendWith({MockitoExtension.class, OutputCaptureExtension.class})
class UserServiceTest {

    private static final ValidatorFactory VALIDATOR_FACTORY = Validation.buildDefaultValidatorFactory();
    private static final Validator VALIDATOR = VALIDATOR_FACTORY.getValidator();

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserMapper userMapper;

    @Mock
    private CurrentUserService currentUserService;

    @Mock
    private JwtService jwtService;

    @Mock
    private DocumentService documentService;

    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private UserService service;

    @BeforeEach
    void setUp() {
        service = new UserService(
                userRepository, passwordEncoder, userMapper, currentUserService, jwtService, documentService);
    }

    @AfterAll
    static void closeValidator() {
        VALIDATOR_FACTORY.close();
    }

    @Test
    void updateProfileChangesOnlyTheThreeProfileFields() {
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        String oldHash = passwordEncoder.encode("unchanged");
        User user = user(7L, "alex", "Alex@Example.com", oldHash);
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.saveAndFlush(user)).thenReturn(user);
        when(userMapper.toDto(user)).thenReturn(new UserResponse(7L, "Alexandra", "Smith", "alex", "new@example.com"));

        UserResponse response = service.updateProfile(
                7L, new UpdateUserRequest(" Alexandra ", " Smith ", " new@example.com ", "unchanged"));

        assertThat(response.getEmail()).isEqualTo("new@example.com");
        assertThat(user.getFirstName()).isEqualTo("Alexandra");
        assertThat(user.getLastName()).isEqualTo("Smith");
        assertThat(user.getEmail()).isEqualTo("new@example.com");
        assertThat(user.getUsername()).isEqualTo("alex");
        assertThat(user.getHashedPassword()).isEqualTo(oldHash);
        verify(userRepository).saveAndFlush(user);
    }

    @Test
    void rejectsEmailUsedByAnotherAccountWithAFieldError() {
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        User user = user(7L, "alex", "old@example.com", passwordEncoder.encode("my-password"));
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.existsByEmailIgnoreCaseAndIdNot("taken@example.com", 7L))
                .thenReturn(true);

        assertThatThrownBy(() -> service.updateProfile(
                        7L, new UpdateUserRequest("Alex", "Smith", "taken@example.com", "my-password")))
                .isInstanceOfSatisfying(DuplicateResourceException.class, error -> {
                    assertThat(error.getMessage()).isEqualTo("Email is already in use");
                    assertThat(error.getFieldErrors()).containsEntry("email", "Email is already in use");
                });
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void allowsTheCurrentUsersEmailWithDifferentCase() {
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        User user = user(7L, "alex", "Alex@Example.com", "hash");
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.saveAndFlush(user)).thenReturn(user);
        when(userMapper.toDto(user)).thenReturn(new UserResponse(7L, "Alex", "Smith", "alex", "alex@example.com"));

        service.updateProfile(7L, new UpdateUserRequest("Alex", "Smith", "alex@example.com", null));

        verify(userRepository, never()).existsByEmailIgnoreCaseAndIdNot(any(), any());
        assertThat(user.getEmail()).isEqualTo("alex@example.com");
    }

    @Test
    void aRacingDuplicateEmailIsLoggedWithoutTheAddress(CapturedOutput output) {
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        User user = user(7L, "alex", "old@example.com", passwordEncoder.encode("my-password"));
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        SQLException sqlException = new SQLException("Key (email)=(new@example.com) already exists.", "23505");
        when(userRepository.saveAndFlush(user))
                .thenThrow(new DataIntegrityViolationException(
                        "unique", new ConstraintViolationException("unique", sqlException, "users_email_lower_key")));

        assertThatThrownBy(() -> service.updateProfile(
                        7L, new UpdateUserRequest("Alex", "Smith", "new@example.com", "my-password")))
                .isInstanceOf(DuplicateResourceException.class);

        assertThat(output.getAll()).contains("users_email_lower_key").doesNotContain("new@example.com");
    }

    @ParameterizedTest
    @ValueSource(strings = {"users_email_key", "users_email_lower_key"})
    void translatesAnEmailUniqueConstraintRaceToTheSameFieldConflict(String constraint) {
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        User user = user(7L, "alex", "old@example.com", passwordEncoder.encode("my-password"));
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.existsByEmailIgnoreCaseAndIdNot("new@example.com", 7L))
                .thenReturn(false);
        SQLException sqlException = new SQLException("duplicate email", "23505");
        ConstraintViolationException constraintViolation =
                new ConstraintViolationException("duplicate email", sqlException, constraint);
        when(userRepository.saveAndFlush(user))
                .thenThrow(new DataIntegrityViolationException("unique", constraintViolation));

        assertThatThrownBy(() -> service.updateProfile(
                        7L, new UpdateUserRequest("Alex", "Smith", "new@example.com", "my-password")))
                .isInstanceOfSatisfying(
                        DuplicateResourceException.class,
                        error -> assertThat(error.getFieldErrors()).containsEntry("email", "Email is already in use"));
    }

    @Test
    void theAddressChangesOnlyWithThePassword() {
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        User user = user(7L, "alex", "old@example.com", passwordEncoder.encode("my-password"));
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));

        assertThatThrownBy(() ->
                        service.updateProfile(7L, new UpdateUserRequest("Alex", "Smith", "new@example.com", null)))
                .isInstanceOfSatisfying(
                        BadRequestException.class,
                        error -> assertThat(error.getFieldErrors())
                                .containsEntry("currentPassword", "Enter your password to change your email address"));
        assertThatThrownBy(() ->
                        service.updateProfile(7L, new UpdateUserRequest("Alex", "Smith", "new@example.com", "a-guess")))
                .isInstanceOfSatisfying(
                        BadRequestException.class,
                        error -> assertThat(error.getFieldErrors())
                                .containsEntry("currentPassword", "Current password is incorrect"));

        assertThat(user.getEmail()).isEqualTo("old@example.com");
        // before anything is said about who else has the address
        verify(userRepository, never()).existsByEmailIgnoreCaseAndIdNot(any(), any());
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void anotherUsersIdReturnsNotFound() {
        when(currentUserService.getCurrentUserId()).thenReturn(8L);

        assertThatThrownBy(() ->
                        service.updateProfile(7L, new UpdateUserRequest("Alex", "Smith", "new@example.com", null)))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(userRepository, never()).findById(any());
    }

    @Test
    void anAccountThatIsGoneReturnsNotFound() {
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        when(userRepository.findById(7L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.findSelfById(7L)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void updateProfileValidatesNamesAndEmail() {
        assertThat(VALIDATOR.validate(new UpdateUserRequest("", "Smith", "valid@example.com", null)))
                .extracting(violation -> violation.getPropertyPath().toString())
                .contains("firstName");
        assertThat(VALIDATOR.validate(new UpdateUserRequest("A".repeat(51), "Smith", "valid@example.com", null)))
                .extracting(violation -> violation.getPropertyPath().toString())
                .contains("firstName");
        assertThat(VALIDATOR.validate(new UpdateUserRequest("Alex", "", "valid@example.com", null)))
                .extracting(violation -> violation.getPropertyPath().toString())
                .contains("lastName");
        assertThat(VALIDATOR.validate(new UpdateUserRequest("Alex", "S".repeat(51), "valid@example.com", null)))
                .extracting(violation -> violation.getPropertyPath().toString())
                .contains("lastName");
        assertThat(VALIDATOR.validate(new UpdateUserRequest("Alex", "Smith", "not-an-email", null)))
                .extracting(violation -> violation.getPropertyPath().toString())
                .contains("email");
        assertThat(VALIDATOR.validate(new UpdateUserRequest("Alex", "Smith", "a".repeat(250) + "@x.com", null)))
                .extracting(violation -> violation.getPropertyPath().toString())
                .contains("email");
    }

    @Test
    void ignoresUsernameAndPasswordHashInProfilePayload() throws Exception {
        when(currentUserService.getCurrentUserId()).thenReturn(7L);
        ObjectMapper mapper = new ObjectMapper();
        UpdateUserRequest request = mapper.readValue("""
                {"firstName":"Updated","lastName":"Name","email":"new@example.com",
                 "username":"attacker","hashedPassword":"replacement","currentPassword":"my-password"}
                """, UpdateUserRequest.class);
        String hash = passwordEncoder.encode("my-password");
        User user = user(7L, "alex", "old@example.com", hash);
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.existsByEmailIgnoreCaseAndIdNot("new@example.com", 7L))
                .thenReturn(false);
        when(userRepository.saveAndFlush(user)).thenReturn(user);
        when(userMapper.toDto(user)).thenReturn(new UserResponse(7L, "Updated", "Name", "alex", "new@example.com"));

        service.updateProfile(7L, request);

        assertThat(user.getUsername()).isEqualTo("alex");
        assertThat(user.getHashedPassword()).isEqualTo(hash);
        assertThat(request.getClass().getRecordComponents())
                .extracting("name")
                .containsExactly("firstName", "lastName", "email", "currentPassword");
    }

    @Test
    void changePasswordRejectsAnIncorrectCurrentPassword() {
        User user = user(7L, "alex", "alex@example.com", passwordEncoder.encode("old-password"));
        when(currentUserService.getCurrentUser()).thenReturn(user);

        assertThatThrownBy(() -> service.changePassword(new ChangePasswordRequest("wrong-password", "new-password")))
                .isInstanceOfSatisfying(
                        BadRequestException.class,
                        error -> assertThat(error.getFieldErrors())
                                .containsEntry("currentPassword", "Current password is incorrect"));
    }

    @Test
    void changePasswordRejectsTheSamePassword() {
        User user = user(7L, "alex", "alex@example.com", passwordEncoder.encode("old-password"));
        when(currentUserService.getCurrentUser()).thenReturn(user);

        assertThatThrownBy(() -> service.changePassword(new ChangePasswordRequest("old-password", "old-password")))
                .isInstanceOfSatisfying(
                        BadRequestException.class,
                        error -> assertThat(error.getFieldErrors()).containsKey("newPassword"));
    }

    @Test
    void changePasswordRejectsTooShortPasswords() {
        User user = user(7L, "alex", "alex@example.com", passwordEncoder.encode("old-password"));
        when(currentUserService.getCurrentUser()).thenReturn(user);

        assertThatThrownBy(() -> service.changePassword(new ChangePasswordRequest("old-password", "short")))
                .isInstanceOfSatisfying(
                        BadRequestException.class,
                        error -> assertThat(error.getFieldErrors()).containsKey("newPassword"));
        assertThat(VALIDATOR.validate(new ChangePasswordRequest("old-password", "short")))
                .extracting(violation -> violation.getPropertyPath().toString())
                .contains("newPassword");
    }

    @Test
    void changePasswordSavesOnlyTheNewEncodedPassword() {
        String oldHash = passwordEncoder.encode("old-password");
        User user = user(7L, "alex", "alex@example.com", oldHash);
        when(currentUserService.getCurrentUser()).thenReturn(user);
        when(userRepository.findTokenVersion(7L)).thenReturn(Optional.of(1));
        when(jwtService.generateToken(7L, 1)).thenReturn("new-token");

        String token = service.changePassword(new ChangePasswordRequest("old-password", "new-password"));

        assertThat(token).isEqualTo("new-token");
        ArgumentCaptor<String> saved = ArgumentCaptor.forClass(String.class);
        verify(userRepository).changePassword(eq(7L), saved.capture());
        assertThat(saved.getValue()).isNotEqualTo(oldHash);
        assertThat(passwordEncoder.matches("new-password", saved.getValue())).isTrue();
        assertThat(passwordEncoder.matches("old-password", saved.getValue())).isFalse();
        // nothing else about the account is written
        verify(userRepository, never()).save(any());
        assertThat(Map.of("currentPassword", "old-password", "newPassword", "new-password"))
                .doesNotContainValue(saved.getValue());
    }

    private static User user(Long id, String username, String email, String hash) {
        User user = new User();
        user.setId(id);
        user.setUsername(username);
        user.setEmail(email);
        user.setFirstName("Alex");
        user.setLastName("Smith");
        user.setHashedPassword(hash);
        return user;
    }
}
