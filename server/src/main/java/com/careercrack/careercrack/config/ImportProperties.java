package com.careercrack.careercrack.config;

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
}
