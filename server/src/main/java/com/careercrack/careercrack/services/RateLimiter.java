package com.careercrack.careercrack.services;

import com.careercrack.careercrack.exceptions.TooManyRequestsException;
import java.time.Duration;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Counts requests in the database. A count starts with the first request and lasts for the window that is given.
 * It is saved on its own, so that it stays when the request that caused it fails. Call it outside other
 * transactions, so that one request never holds two connections.
 */
@Slf4j
@Service
public class RateLimiter {

    // one statement, so that requests arriving together are each counted
    private static final String COUNT = """
            INSERT INTO careercrack.rate_limits AS counter (bucket, window_start, hits)
            VALUES (:bucket, now(), 1)
            ON CONFLICT (bucket) DO UPDATE SET
                hits = CASE WHEN counter.window_start > now() - make_interval(secs => :seconds)
                            THEN counter.hits + 1 ELSE 1 END,
                window_start = CASE WHEN counter.window_start > now() - make_interval(secs => :seconds)
                                    THEN counter.window_start ELSE now() END
            RETURNING hits,
                ceil(extract(epoch FROM window_start + make_interval(secs => :seconds) - now())) AS seconds_left
            """;

    // no window is longer than a day. Skips rows that another request is working on, so that nothing waits
    private static final String REMOVE_OLD = """
            DELETE FROM careercrack.rate_limits WHERE bucket IN (
                SELECT bucket FROM careercrack.rate_limits
                WHERE window_start < now() - interval '1 day'
                LIMIT 100 FOR UPDATE SKIP LOCKED)
            """;

    private final JdbcClient jdbc;

    public RateLimiter(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Counts one request, and refuses it with a TooManyRequestsException once there are more than the limit. */
    @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = TooManyRequestsException.class)
    public void attempt(String bucket, int limit, Duration window) {
        Counter counter = jdbc.sql(COUNT)
                .param("bucket", bucket)
                .param("seconds", (double) window.toSeconds())
                .query((row, number) -> new Counter(row.getInt("hits"), row.getLong("seconds_left")))
                .single();
        jdbc.sql(REMOVE_OLD).update();
        if (counter.hits() > limit) {
            log.warn("Refused, over the limit: {}", bucket);
            throw new TooManyRequestsException(counter.secondsLeft());
        }
    }

    /** Starts the count again, for example after a successful login. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void reset(String bucket) {
        jdbc.sql("DELETE FROM careercrack.rate_limits WHERE bucket = :bucket")
                .param("bucket", bucket)
                .update();
    }

    private record Counter(int hits, long secondsLeft) {}
}
