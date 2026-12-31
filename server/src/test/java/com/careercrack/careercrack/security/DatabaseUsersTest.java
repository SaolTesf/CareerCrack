package com.careercrack.careercrack.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.support.ResourcePropertySource;

/** The user that changes the tables can be another one than the user that reads and writes their rows. */
class DatabaseUsersTest {

    @Test
    void migrationsSignInAsTheirOwnUserWhenOneIsGiven() throws IOException {
        StandardEnvironment environment = settings(Map.of(
                "JDBC_DATABASE_USERNAME",
                "app",
                "JDBC_DATABASE_PASSWORD",
                "app-secret",
                "FLYWAY_DB_USERNAME",
                "owner",
                "FLYWAY_DB_PASSWORD",
                "owner-secret"));

        assertThat(environment.getProperty("spring.flyway.user")).isEqualTo("owner");
        assertThat(environment.getProperty("spring.flyway.password")).isEqualTo("owner-secret");
        assertThat(environment.getProperty("spring.datasource.username")).isEqualTo("app");
    }

    @Test
    void migrationsSignInAsTheApplicationsUserWhenNoOtherIsGiven() throws IOException {
        StandardEnvironment environment =
                settings(Map.of("JDBC_DATABASE_USERNAME", "app", "JDBC_DATABASE_PASSWORD", "app-secret"));

        assertThat(environment.getProperty("spring.flyway.user")).isEqualTo("app");
        assertThat(environment.getProperty("spring.flyway.password")).isEqualTo("app-secret");
    }

    @Test
    void migrationsFollowTheApplicationsUserHoweverItIsGiven() throws IOException {
        StandardEnvironment environment =
                settings(Map.of("spring.datasource.username", "pool", "spring.datasource.password", "pool-secret"));

        assertThat(environment.getProperty("spring.flyway.user")).isEqualTo("pool");
        assertThat(environment.getProperty("spring.flyway.password")).isEqualTo("pool-secret");
    }

    // application.properties with only the given variables: not those of the machine the tests run on
    private static StandardEnvironment settings(Map<String, Object> variables) throws IOException {
        StandardEnvironment environment = new StandardEnvironment();
        environment.getPropertySources().remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME);
        environment.getPropertySources().remove(StandardEnvironment.SYSTEM_PROPERTIES_PROPERTY_SOURCE_NAME);
        environment.getPropertySources().addFirst(new MapPropertySource("variables", variables));
        environment.getPropertySources().addLast(new ResourcePropertySource("classpath:application.properties"));
        return environment;
    }
}
