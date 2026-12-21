package com.careercrack.careercrack.exceptions;

import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import java.sql.SQLException;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;

class SqlExceptionUtilsTest {

    @Test
    void returnsEmptyListForNullRoot() {
        assertThat(SqlExceptionUtils.causesOf(null)).isEmpty();
        assertNull(SqlExceptionUtils.findSqlException(List.of()));
        assertThat(SqlExceptionUtils.findConstraintName(List.of())).isNull();
    }

    @Test
    void prefersSqlExceptionWithNonBlankSqlStateInCauseChain() {
        SQLException withoutState = new SQLException("wrapper", "");
        SQLException withState = new SQLException("duplicate email", "23505");
        withoutState.initCause(withState);

        List<Throwable> causes = SqlExceptionUtils.causesOf(new RuntimeException(withoutState));

        assertSame(withState, SqlExceptionUtils.findSqlException(causes));
    }

    @Test
    void fallsBackToSqlExceptionWithoutSqlState() {
        SQLException withoutState = new SQLException("no state");

        List<Throwable> causes = SqlExceptionUtils.causesOf(new RuntimeException(withoutState));

        assertSame(withoutState, SqlExceptionUtils.findSqlException(causes));
    }

    @Test
    void followsJdbcExceptionAndNextExceptionLinks() {
        SQLException batchWrapper = new SQLException("batch error");
        SQLException next = new SQLException("duplicate key", "23505");
        batchWrapper.setNextException(next);
        ConstraintViolationException violation =
                new ConstraintViolationException("constraint", batchWrapper, "users_email_key");

        List<Throwable> causes = SqlExceptionUtils.causesOf(new DataIntegrityViolationException("fail", violation));

        assertSame(next, SqlExceptionUtils.findSqlException(causes));
        assertThat(SqlExceptionUtils.findConstraintName(causes)).isEqualTo("users_email_key");
    }

    @Test
    void handlesCyclicCauseChainsWithoutLooping() {
        SQLException first = new SQLException("first");
        SQLException second = new SQLException("second", "23505");
        first.initCause(second);
        second.initCause(first);

        List<Throwable> causes = SqlExceptionUtils.causesOf(first);

        assertThat(causes).containsExactly(first, second);
        assertSame(second, SqlExceptionUtils.findSqlException(causes));
    }

    @Test
    void ignoresBlankConstraintNames() {
        ConstraintViolationException named =
                new ConstraintViolationException("named", new SQLException("err", "23505"), "users_email_key");
        SQLException blankSql = new SQLException("err", "23505");
        blankSql.initCause(named);
        ConstraintViolationException blank =
                new ConstraintViolationException("blank", blankSql, "   ");

        List<Throwable> causes = SqlExceptionUtils.causesOf(blank);

        assertThat(SqlExceptionUtils.findConstraintName(causes)).isEqualTo("users_email_key");
    }
}
