package com.careercrack.careercrack.common;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Put on a password that is about to be set: it must be no longer than what BCrypt reads, and not one that everybody
 * uses. Passwords that are only checked, such as the one typed at login, do not get it.
 */
@Documented
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = NewPasswordValidator.class)
public @interface NewPassword {
    String message() default "Choose another password";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
