package com.careercrack.careercrack.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** Settings for uploaded documents, read from application.properties (app.storage.*). Both are optional. */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "app.storage")
public class StorageProperties {

    // the folder uploaded files are saved in; a relative path is relative to where the app is started
    private String directory = "./data/documents";

    // how many documents one user may keep, so nobody can fill the disk
    private int maxDocumentsPerUser = 200;
}
