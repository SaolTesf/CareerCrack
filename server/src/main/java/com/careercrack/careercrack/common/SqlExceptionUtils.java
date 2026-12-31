package com.careercrack.careercrack.common;

import java.sql.SQLException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Set;
import org.hibernate.JDBCException;
import org.hibernate.exception.ConstraintViolationException;

public final class SqlExceptionUtils {
    private SqlExceptionUtils() {}

    public static List<Throwable> causesOf(Throwable root) {
        if (root == null) {
            return List.of();
        }
        Deque<Throwable> pending = new ArrayDeque<>();
        Set<Throwable> visited = Collections.newSetFromMap(new IdentityHashMap<>());
        List<Throwable> causes = new ArrayList<>();
        pending.add(root);
        while (!pending.isEmpty()) {
            Throwable cause = pending.removeFirst();
            if (!visited.add(cause)) {
                continue;
            }
            causes.add(cause);
            if (cause.getCause() != null) {
                pending.addLast(cause.getCause());
            }
            if (cause instanceof JDBCException jdbcException && jdbcException.getSQLException() != null) {
                pending.addLast(jdbcException.getSQLException());
            }
            if (cause instanceof SQLException sqlException && sqlException.getNextException() != null) {
                pending.addLast(sqlException.getNextException());
            }
        }
        return causes;
    }

    public static SQLException findSqlException(List<Throwable> causes) {
        SQLException fallback = null;
        for (Throwable cause : causes) {
            if (cause instanceof SQLException sqlException) {
                if (sqlException.getSQLState() != null
                        && !sqlException.getSQLState().isBlank()) {
                    return sqlException;
                }
                if (fallback == null) {
                    fallback = sqlException;
                }
            }
        }
        return fallback;
    }

    /**
     * The same failure without its messages, for the log: those of a database error quote the values it refused. The
     * kinds of error and where they were thrown are kept.
     */
    public static Throwable withoutMessages(Throwable thrown) {
        Set<Throwable> visited = Collections.newSetFromMap(new IdentityHashMap<>());
        Throwable copy = null;
        Throwable last = null;
        for (Throwable cause = thrown; cause != null && visited.add(cause); cause = cause.getCause()) {
            Throwable next = new Throwable(cause.getClass().getName());
            next.setStackTrace(cause.getStackTrace());
            if (last == null) {
                copy = next;
            } else {
                last.initCause(next);
            }
            last = next;
        }
        return copy;
    }

    public static String findConstraintName(List<Throwable> causes) {
        for (Throwable cause : causes) {
            if (cause instanceof ConstraintViolationException violation) {
                String name = violation.getConstraintName();
                if (name != null && !name.isBlank()) {
                    return name;
                }
            }
        }
        return null;
    }
}
