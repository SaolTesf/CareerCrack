package com.careercrack.careercrack.document;

import com.google.cloud.storage.Storage;
import com.google.cloud.storage.StorageOptions;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(prefix = "app.storage", name = "type", havingValue = "gcs")
public class GcsStorageConfiguration {

    @Bean
    Storage googleCloudStorageClient() {
        return StorageOptions.getDefaultInstance().getService();
    }
}
