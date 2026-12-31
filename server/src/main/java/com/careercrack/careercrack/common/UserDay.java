package com.careercrack.careercrack.common;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Today's date where the user is. The website names the user's time zone in a header; without one, or with one that
 * is not known here, it is the server's date.
 */
@Component
public class UserDay {

    public static final String TIME_ZONE_HEADER = "X-Time-Zone";

    public LocalDate today() {
        return today(Clock.systemDefaultZone());
    }

    /** The same by a given clock, whose own zone is used when the request names none. */
    public LocalDate today(Clock clock) {
        return LocalDate.now(clock.withZone(zone(clock.getZone())));
    }

    private static ZoneId zone(ZoneId unnamed) {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            String name = attributes.getRequest().getHeader(TIME_ZONE_HEADER);
            if (name != null) {
                try {
                    return ZoneId.of(name);
                } catch (DateTimeException unknown) {
                    // the date in the clock's own zone is used
                }
            }
        }
        return unnamed;
    }
}
