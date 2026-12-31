package com.careercrack.careercrack.common;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.stream.Collectors;

public class NewPasswordValidator implements ConstraintValidator<NewPassword, String> {

    // lower case, one in each line. Its origin is in common-passwords-LICENSE.txt
    private static final Set<String> COMMON = commonPasswords();

    @Override
    public boolean isValid(String password, ConstraintValidatorContext context) {
        // a missing or short one is for @NotBlank and @Size to report
        if (password == null || password.length() < PasswordRules.MIN_LENGTH) {
            return true;
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > PasswordRules.MAX_BYTES) {
            return refuse(context, "Password can be at most 72 characters, or fewer with accents or emoji");
        }
        if (COMMON.contains(Text.lowerCase(password))) {
            return refuse(context, "That password is too common. Choose another one");
        }
        return true;
    }

    private static boolean refuse(ConstraintValidatorContext context, String message) {
        context.disableDefaultConstraintViolation();
        context.buildConstraintViolationWithTemplate(message).addConstraintViolation();
        return false;
    }

    private static Set<String> commonPasswords() {
        try (var file = NewPasswordValidator.class.getResourceAsStream("/common-passwords.txt");
                var lines = new BufferedReader(new InputStreamReader(file, StandardCharsets.UTF_8))) {
            return lines.lines().collect(Collectors.toUnmodifiableSet());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
