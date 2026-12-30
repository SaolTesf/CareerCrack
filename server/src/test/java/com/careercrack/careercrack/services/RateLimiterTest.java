package com.careercrack.careercrack.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.careercrack.careercrack.exceptions.TooManyRequestsException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;

@SpringBootTest
class RateLimiterTest {

    private static final Duration HOUR = Duration.ofHours(1);

    @Autowired
    private RateLimiter rateLimiter;

    @Autowired
    private JdbcClient jdbc;

    private final String bucket = "test:" + UUID.randomUUID();

    @AfterEach
    void removeCounters() {
        jdbc.sql("DELETE FROM careercrack.rate_limits WHERE bucket LIKE 'test:%'")
                .update();
    }

    @Test
    void theCountIsExactWhenRequestsArriveTogether() throws Exception {
        List<Callable<Boolean>> requests = new ArrayList<>();
        for (int i = 0; i < 40; i++) {
            requests.add(() -> {
                try {
                    rateLimiter.attempt(bucket, 10, HOUR);
                    return true;
                } catch (TooManyRequestsException e) {
                    return false;
                }
            });
        }

        int allowed = 0;
        try (ExecutorService threads = Executors.newFixedThreadPool(20)) {
            for (Future<Boolean> answer : threads.invokeAll(requests)) {
                if (answer.get()) {
                    allowed++;
                }
            }
        }

        assertThat(allowed).isEqualTo(10);
    }

    @Test
    void theCountStartsAgainAfterTheWindow() {
        rateLimiter.attempt(bucket, 1, HOUR);
        assertThatThrownBy(() -> rateLimiter.attempt(bucket, 1, HOUR))
                .isInstanceOfSatisfying(
                        TooManyRequestsException.class,
                        refusal -> assertThat(refusal.getRetryAfterSeconds()).isBetween(3500L, 3600L));

        startedAgo(bucket, 61);

        rateLimiter.attempt(bucket, 1, HOUR);
    }

    @Test
    void aResetStartsTheCountAgain() {
        rateLimiter.attempt(bucket, 1, HOUR);

        rateLimiter.reset(bucket);

        rateLimiter.attempt(bucket, 1, HOUR);
    }

    @Test
    void countersOlderThanADayAreRemoved() {
        rateLimiter.attempt(bucket, 1, HOUR);
        startedAgo(bucket, 25 * 60);

        rateLimiter.attempt("test:" + UUID.randomUUID(), 1, HOUR);

        assertThat(jdbc.sql("SELECT count(*) FROM careercrack.rate_limits WHERE bucket = :bucket")
                        .param("bucket", bucket)
                        .query(Integer.class)
                        .single())
                .isZero();
    }

    private void startedAgo(String which, int minutes) {
        jdbc.sql("UPDATE careercrack.rate_limits SET window_start = now() - make_interval(mins => :minutes) "
                        + "WHERE bucket = :bucket")
                .param("minutes", minutes)
                .param("bucket", which)
                .update();
    }
}
