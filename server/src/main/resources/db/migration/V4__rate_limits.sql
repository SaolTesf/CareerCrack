-- one counter for each kind of request and whoever is making it, see RateLimiter. In the database, so that every
-- copy of the application counts in the same place
CREATE TABLE careercrack.rate_limits
(
    bucket       VARCHAR(200) PRIMARY KEY,
    window_start TIMESTAMPTZ NOT NULL,
    hits         INTEGER     NOT NULL
);

CREATE INDEX rate_limits_window_start ON careercrack.rate_limits (window_start);
