package com.careercrack.careercrack.common;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.sql.SQLException;
import org.hibernate.PropertyValueException;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
    private final Logger logger = (Logger) LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private final ListAppender<ILoggingEvent> appender = new ListAppender<>();

    @BeforeEach
    void captureLogs() {
        appender.start();
        logger.addAppender(appender);
    }

    @AfterEach
    void stopCapturingLogs() {
        logger.detachAppender(appender);
        appender.stop();
    }

    @Test
    void aBusyServerAnswers503AndSaysWhenToTryAgain() {
        ResponseEntity<ErrorResponse> response = handler.handleServerBusy(new ServerBusyException("Still busy"));

        assertResponse(response, HttpStatus.SERVICE_UNAVAILABLE, "Still busy");
        assertThat(response.getHeaders().getFirst(HttpHeaders.RETRY_AFTER)).isEqualTo("60");
    }

    @Test
    void mapsUniqueConstraintToNamedConflictAndKeepsDriverDetailsOutOfResponse() {
        ResponseEntity<ErrorResponse> response = handle("23505", "uq_companies_user_name", "POST");

        assertResponse(response, HttpStatus.CONFLICT, "A company with that name already exists");
        assertSafeBody(response);
        assertCauseLogged("23505");
    }

    @ParameterizedTest
    @CsvSource({"users_email_lower_key, Email is already in use", "users_username_lower_key, Username is already taken"
    })
    void namesWhatWasTakenWhenOnlyTheCapitalsDiffer(String index, String message) {
        ResponseEntity<ErrorResponse> response = handle("23505", index, "POST");

        assertResponse(response, HttpStatus.CONFLICT, message);
        assertSafeBody(response);
    }

    @Test
    void mapsUnknownUniqueConstraintToGenericDuplicateConflict() {
        ResponseEntity<ErrorResponse> response = handle("23505", "unmapped_unique_key", "POST");

        assertResponse(response, HttpStatus.CONFLICT, "A record with that value already exists");
        assertSafeBody(response);
        assertCauseLogged("23505");
    }

    @Test
    void mapsMissingParentOnWriteToBadRequest() {
        ResponseEntity<ErrorResponse> response = handle("23503", "fk_problem_user", "PUT");

        assertResponse(response, HttpStatus.BAD_REQUEST, "A referenced record does not exist");
        assertSafeBody(response);
        assertCauseLogged("23503");
    }

    @Test
    void mapsDeleteBlockedByForeignKeyToConflict() {
        ResponseEntity<ErrorResponse> response = handle("23503", "fk_application_company", "DELETE");

        assertResponse(response, HttpStatus.CONFLICT, "This record is still used by other records");
        assertSafeBody(response);
        assertCauseLogged("23503");
    }

    @Test
    void mapsPostgresRestrictDeleteViolationToConflict() {
        ResponseEntity<ErrorResponse> response = handle("23001", "fk_application_company", "DELETE");

        assertResponse(response, HttpStatus.CONFLICT, "This record is still used by other records");
        assertSafeBody(response);
        assertCauseLogged("23001");
    }

    @Test
    void mapsNotNullViolationToBadRequest() {
        ResponseEntity<ErrorResponse> response = handle("23502", null, "POST");

        assertResponse(response, HttpStatus.BAD_REQUEST, "A required value is missing");
        assertSafeBody(response);
        assertCauseLogged("23502");
    }

    @Test
    void includesHibernatePropertyForDerivableNotNullField() {
        PropertyValueException propertyViolation =
                new PropertyValueException("required property missing", "Company", "name");
        propertyViolation.initCause(new SQLException("driver details", "23502"));
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setMethod("POST");

        ResponseEntity<ErrorResponse> response = handler.handleDataIntegrity(
                new DataIntegrityViolationException("persistence failure", propertyViolation), request);

        assertResponse(response, HttpStatus.BAD_REQUEST, "A required value is missing");
        assertThat(response.getBody().fieldErrors()).containsEntry("name", "A required value is missing");
        assertCauseLogged("23502");
    }

    @Test
    void mapsCheckViolationToBadRequest() {
        ResponseEntity<ErrorResponse> response = handle("23514", "chk_application_status", "PUT");

        assertResponse(response, HttpStatus.BAD_REQUEST, "A value is not allowed");
        assertSafeBody(response);
        assertCauseLogged("23514");
    }

    @Test
    void mapsStringTooLongToBadRequest() {
        ResponseEntity<ErrorResponse> response = handle("22001", null, "PUT");

        assertResponse(response, HttpStatus.BAD_REQUEST, "A value is too long to be saved");
        assertSafeBody(response);
        assertCauseLogged("22001");
    }

    @Test
    void mapsNumericOutOfRangeToBadRequest() {
        ResponseEntity<ErrorResponse> response = handle("22003", null, "PUT");

        assertResponse(response, HttpStatus.BAD_REQUEST, "A number is out of range");
        assertSafeBody(response);
        assertCauseLogged("22003");
    }

    @Test
    void mapsUnknownIntegrityFailureToGenericServerErrorAndLogsStackTrace() {
        ResponseEntity<ErrorResponse> response = handle("99999", null, "PUT");

        assertResponse(response, HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong");
        assertSafeBody(response);
        assertThat(appender.list).hasSize(1);
        ILoggingEvent log = appender.list.getFirst();
        assertThat(log.getFormattedMessage()).contains("SQLState=99999").doesNotContain("driver detail");
        // where it happened is kept, without the messages, which quote what was sent
        assertThat(log.getThrowableProxy()).isNotNull();
        assertThat(log.getThrowableProxy().getMessage()).isEqualTo(DataIntegrityViolationException.class.getName());
        for (var thrown = log.getThrowableProxy(); thrown != null; thrown = thrown.getCause()) {
            assertThat(thrown.getMessage()).doesNotContain("driver detail", "persistence failure");
        }
    }

    @Test
    void anUnexpectedDatabaseErrorIsLoggedWithoutItsMessages() {
        ResponseEntity<ErrorResponse> response = handler.handleGeneric(
                new IllegalStateException("could not save", new SQLException("driver detail", "XX000")));

        assertResponse(response, HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong");
        assertThat(appender.list).hasSize(1);
        var thrown = appender.list.getFirst().getThrowableProxy();
        assertThat(thrown.getMessage()).isEqualTo(IllegalStateException.class.getName());
        assertThat(thrown.getCause().getMessage()).isEqualTo(SQLException.class.getName() + " SQLState=XX000");
    }

    @Test
    void theNameOfTheRefusingRuleStaysInTheLog() {
        SQLException refused = new SQLException("driver detail", "23505");
        handler.handleGeneric(new ConstraintViolationException("database constraint", refused, "users_email_key"));

        var thrown = appender.list.getFirst().getThrowableProxy();
        assertThat(thrown.getMessage())
                .isEqualTo(ConstraintViolationException.class.getName() + " constraint=users_email_key");
    }

    @Test
    void anyOtherUnexpectedErrorIsLoggedInFull() {
        handler.handleGeneric(new IllegalStateException("the disk is full"));

        assertThat(appender.list.getFirst().getThrowableProxy().getMessage()).isEqualTo("the disk is full");
    }

    private ResponseEntity<ErrorResponse> handle(String sqlState, String constraintName, String method) {
        SQLException sqlException = new SQLException("driver detail: table careercrack.problems failed", sqlState);
        Throwable cause = constraintName == null
                ? sqlException
                : new ConstraintViolationException("database constraint", sqlException, constraintName);
        DataIntegrityViolationException exception = new DataIntegrityViolationException("persistence failure", cause);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setMethod(method);
        return handler.handleDataIntegrity(exception, request);
    }

    private void assertResponse(ResponseEntity<ErrorResponse> response, HttpStatus status, String message) {
        assertThat(response.getStatusCode()).isEqualTo(status);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(status.value());
        assertThat(response.getBody().error()).isEqualTo(status.getReasonPhrase());
        assertThat(response.getBody().message()).isEqualTo(message);
    }

    private void assertSafeBody(ResponseEntity<ErrorResponse> response) {
        assertThat(response.getBody().toString())
                .doesNotContain("driver detail", "careercrack.problems", "uq_companies_user_name", "SQLState");
    }

    private void assertCauseLogged(String sqlState) {
        assertThat(appender.list).hasSize(1);
        assertThat(appender.list.getFirst().getFormattedMessage())
                .contains("SQLState=" + sqlState)
                .doesNotContain("driver detail");
        assertThat(appender.list.getFirst().getThrowableProxy()).isNull();
    }
}
