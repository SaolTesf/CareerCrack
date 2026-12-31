package com.careercrack.careercrack.common;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.hibernate.PropertyValueException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final String DEFAULT_DUPLICATE_MESSAGE = "A record with that value already exists";
    private static final Map<String, String> UNIQUE_VIOLATION_MESSAGES = Map.ofEntries(
            Map.entry("application_activities_pkey", "An activity with that ID already exists"),
            Map.entry("application_contacts_pkey", "This contact is already linked to the application"),
            Map.entry("application_documents_pkey", "This document is already attached to the application"),
            Map.entry("application_events_pkey", "An event with that ID already exists"),
            Map.entry("application_status_history_pkey", "A status history entry with that ID already exists"),
            Map.entry("applications_pkey", "An application with that ID already exists"),
            Map.entry("companies_pkey", "A company with that ID already exists"),
            Map.entry("contacts_pkey", "A contact with that ID already exists"),
            Map.entry("documents_pkey", "A document with that ID already exists"),
            Map.entry("import_jobs_pkey", "An import with that ID already exists"),
            Map.entry("users_username_key", "Username is already taken"),
            Map.entry("users_email_key", "Email is already in use"),
            Map.entry("users_username_lower_key", "Username is already taken"),
            Map.entry("users_email_lower_key", "Email is already in use"),
            Map.entry("problem_categories_name_key", "A problem category with that name already exists"),
            Map.entry("problem_categories_pkey", "A problem category with that ID already exists"),
            Map.entry("problem_resources_pkey", "A problem resource with that ID already exists"),
            Map.entry("problem_tags_pkey", "This tag is already assigned to the problem"),
            Map.entry("problems_pkey", "A problem with that ID already exists"),
            Map.entry("tags_name_key", "A tag with that name already exists"),
            Map.entry("tags_pkey", "A tag with that ID already exists"),
            Map.entry("users_pkey", "A user with that ID already exists"),
            Map.entry("uq_companies_user_name", "A company with that name already exists"),
            Map.entry("uq_document_version", "A document with that name and version already exists"));

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new HashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(fe -> fieldErrors.put(fe.getField(), fe.getDefaultMessage()));
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(
                        HttpStatus.BAD_REQUEST.value(), "Bad Request", "One or more fields are invalid", fieldErrors));
    }

    @ExceptionHandler(jakarta.validation.ConstraintViolationException.class)
    public ResponseEntity<ErrorResponse> handleConstraintViolation(jakarta.validation.ConstraintViolationException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (ConstraintViolation<?> violation : ex.getConstraintViolations()) {
            String path = violation.getPropertyPath().toString();
            fieldErrors.putIfAbsent(path.substring(path.lastIndexOf('.') + 1), violation.getMessage());
        }
        log.warn("Entity validation failed (the DTO should have caught this): {}", fieldErrors);
        return validationFailed(fieldErrors);
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<ErrorResponse> handleInvalidCredentials(InvalidCredentialsException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(new ErrorResponse(HttpStatus.UNAUTHORIZED.value(), "Unauthorized", ex.getMessage()));
    }

    @ExceptionHandler(AuthenticationCredentialsNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleMissingAuthentication(AuthenticationCredentialsNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(new ErrorResponse(HttpStatus.UNAUTHORIZED.value(), "Unauthorized", "Authentication is required"));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDenied(AccessDeniedException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(new ErrorResponse(
                        HttpStatus.FORBIDDEN.value(), "Forbidden", "You are not allowed to perform this action"));
    }

    @ExceptionHandler(DuplicateResourceException.class)
    public ResponseEntity<ErrorResponse> handleDuplicate(DuplicateResourceException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(new ErrorResponse(HttpStatus.CONFLICT.value(), "Conflict", ex.getMessage(), ex.getFieldErrors()));
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ErrorResponse> handleConflict(ConflictException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(new ErrorResponse(HttpStatus.CONFLICT.value(), "Conflict", ex.getMessage()));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrity(
            DataIntegrityViolationException ex, HttpServletRequest request) {
        List<Throwable> causes = SqlExceptionUtils.causesOf(ex);
        SQLException sqlException = SqlExceptionUtils.findSqlException(causes);
        String sqlState = sqlException == null ? null : sqlException.getSQLState();
        String constraintName = SqlExceptionUtils.findConstraintName(causes);

        HttpStatus status;
        String message;
        Map<String, String> fieldErrors = null;
        switch (sqlState == null ? "" : sqlState) {
            case "23505" -> {
                status = HttpStatus.CONFLICT;
                message = UNIQUE_VIOLATION_MESSAGES.getOrDefault(constraintName, DEFAULT_DUPLICATE_MESSAGE);
            }
            case "23503" -> {
                if ("DELETE".equalsIgnoreCase(request.getMethod())) {
                    status = HttpStatus.CONFLICT;
                    message = "This record is still used by other records";
                } else {
                    status = HttpStatus.BAD_REQUEST;
                    message = "A referenced record does not exist";
                }
            }
            case "23001" -> {
                if ("DELETE".equalsIgnoreCase(request.getMethod())) {
                    status = HttpStatus.CONFLICT;
                    message = "This record is still used by other records";
                } else {
                    log.error(
                            "Unmapped data integrity violation: SQLState={}, constraint={}",
                            sqlState,
                            constraintName,
                            SqlExceptionUtils.withoutMessages(ex));
                    return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                            .body(new ErrorResponse(
                                    HttpStatus.INTERNAL_SERVER_ERROR.value(),
                                    "Internal Server Error",
                                    "Something went wrong"));
                }
            }
            case "23502" -> {
                status = HttpStatus.BAD_REQUEST;
                message = "A required value is missing";
                String fieldName = causes.stream()
                        .filter(PropertyValueException.class::isInstance)
                        .map(PropertyValueException.class::cast)
                        .map(PropertyValueException::getPropertyName)
                        .filter(name -> name != null && !name.isBlank())
                        .findFirst()
                        .orElse(null);
                if (fieldName != null) {
                    fieldErrors = Map.of(fieldName, message);
                }
            }
            case "23514" -> {
                status = HttpStatus.BAD_REQUEST;
                message = "A value is not allowed";
            }
            case "22001" -> {
                status = HttpStatus.BAD_REQUEST;
                message = "A value is too long to be saved";
            }
            case "22003" -> {
                status = HttpStatus.BAD_REQUEST;
                message = "A number is out of range";
            }
            default -> {
                log.error(
                        "Unmapped data integrity violation: SQLState={}, constraint={}",
                        sqlState,
                        constraintName,
                        SqlExceptionUtils.withoutMessages(ex));
                return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                        .body(new ErrorResponse(
                                HttpStatus.INTERNAL_SERVER_ERROR.value(),
                                "Internal Server Error",
                                "Something went wrong"));
            }
        }

        // without the driver's message, which quotes the values that were refused
        log.warn("Data integrity violation: SQLState={}, constraint={}", sqlState, constraintName);
        return ResponseEntity.status(status)
                .body(new ErrorResponse(status.value(), status.getReasonPhrase(), message, fieldErrors));
    }

    @ExceptionHandler(TooManyRequestsException.class)
    public ResponseEntity<ErrorResponse> handleTooManyRequests(TooManyRequestsException ex) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.getRetryAfterSeconds()))
                .body(new ErrorResponse(HttpStatus.TOO_MANY_REQUESTS.value(), "Too Many Requests", ex.getMessage()));
    }

    @ExceptionHandler(ServerBusyException.class)
    public ResponseEntity<ErrorResponse> handleServerBusy(ServerBusyException ex) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header(HttpHeaders.RETRY_AFTER, "60")
                .body(new ErrorResponse(
                        HttpStatus.SERVICE_UNAVAILABLE.value(), "Service Unavailable", ex.getMessage()));
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleNotFound(ResourceNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(new ErrorResponse(HttpStatus.NOT_FOUND.value(), "Not Found", ex.getMessage()));
    }

    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ErrorResponse> handleBadRequest(BadRequestException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(
                        HttpStatus.BAD_REQUEST.value(), "Bad Request", ex.getMessage(), ex.getFieldErrors()));
    }

    @ExceptionHandler({
        HttpMessageNotReadableException.class,
        MethodArgumentTypeMismatchException.class,
        MissingServletRequestParameterException.class
    })
    public ResponseEntity<ErrorResponse> handleMalformedRequest(Exception ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(HttpStatus.BAD_REQUEST.value(), "Bad Request", "The request is invalid"));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleMethodNotAllowed(HttpRequestMethodNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
                .body(new ErrorResponse(
                        HttpStatus.METHOD_NOT_ALLOWED.value(),
                        "Method Not Allowed",
                        "This HTTP method is not supported for the requested resource"));
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleUnsupportedMediaType(HttpMediaTypeNotSupportedException ex) {
        return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
                .body(new ErrorResponse(
                        HttpStatus.UNSUPPORTED_MEDIA_TYPE.value(),
                        "Unsupported Media Type",
                        "The request media type is not supported"));
    }

    @ExceptionHandler(HttpMediaTypeNotAcceptableException.class)
    public ResponseEntity<ErrorResponse> handleNotAcceptable(HttpMediaTypeNotAcceptableException ex) {
        return ResponseEntity.status(HttpStatus.NOT_ACCEPTABLE)
                .body(new ErrorResponse(
                        HttpStatus.NOT_ACCEPTABLE.value(),
                        "Not Acceptable",
                        "The requested response type is not available"));
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<ErrorResponse> handleMissingRequestPart(MissingServletRequestPartException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(
                        HttpStatus.BAD_REQUEST.value(), "Bad Request", "A required request part is missing"));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorResponse> handleUploadTooLarge(MaxUploadSizeExceededException ex) {
        return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE)
                .body(new ErrorResponse(
                        HttpStatus.CONTENT_TOO_LARGE.value(), "Payload Too Large", "The uploaded file is too large"));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> handleResourceNotFound(NoResourceFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(new ErrorResponse(HttpStatus.NOT_FOUND.value(), "Not Found", "Resource not found"));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleGeneric(Exception ex) {
        // a database error quotes the values it was given, so only where it happened is logged
        boolean fromDatabase = SqlExceptionUtils.findSqlException(SqlExceptionUtils.causesOf(ex)) != null;
        log.error("Unhandled exception", fromDatabase ? SqlExceptionUtils.withoutMessages(ex) : ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new ErrorResponse(
                        HttpStatus.INTERNAL_SERVER_ERROR.value(), "Internal Server Error", "Something went wrong"));
    }

    private static ResponseEntity<ErrorResponse> validationFailed(Map<String, String> fieldErrors) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(
                        HttpStatus.BAD_REQUEST.value(), "Bad Request", "One or more fields are invalid", fieldErrors));
    }
}
