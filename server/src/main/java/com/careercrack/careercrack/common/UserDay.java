package com.careercrack.careercrack.common;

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
        return LocalDate.now(zone());
    }

    private static ZoneId zone() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            String name = attributes.getRequest().getHeader(TIME_ZONE_HEADER);
            if (name != null) {
                try {
                    return ZoneId.of(name);
                } catch (DateTimeException unknown) {
                    // the server's own date is used
                }
            }
        }
        return ZoneId.systemDefault();
    }
}
