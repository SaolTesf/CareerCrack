package com.careercrack.careercrack.transfer;

import java.time.Duration;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** Settings for importing applications, read from application.properties (app.import.*). Optional. */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "app.import")
public class ImportProperties {

    // the most rows one file may have, so a single upload cannot keep the server busy for minutes
    private int maxRows = 1000;

    // imports run one at a time; an upload that has waited this long for its turn is told to try again
    private Duration maxWait = Duration.ofSeconds(20);
}
