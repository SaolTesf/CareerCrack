package com.careercrack.careercrack.services;

import com.careercrack.careercrack.common.ResourceNotFoundException;
import com.careercrack.careercrack.common.StorageException;
import com.careercrack.careercrack.config.StorageProperties;
import com.google.cloud.storage.Blob;
import com.google.cloud.storage.BlobId;
import com.google.cloud.storage.BlobInfo;
import com.google.cloud.storage.Storage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.channels.Channels;
import java.util.UUID;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@ConditionalOnProperty(prefix = "app.storage", name = "type", havingValue = "gcs")
public class GcsFileStorageService implements FileStorageService {

    private static final Pattern KEY = Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

    private final Storage storage;
    private final String bucket;

    public GcsFileStorageService(StorageProperties properties, Storage storage) {
        this.bucket = properties.getBucket();
        if (bucket == null || bucket.isBlank()) {
            throw new IllegalStateException("app.storage.bucket must be set when GCS storage is enabled");
        }
        this.storage = storage;
    }

    @Override
    public String store(InputStream content) {
        String key = UUID.randomUUID().toString();
        BlobInfo blob = BlobInfo.newBuilder(BlobId.of(bucket, key)).build();
        try {
            // sent in one request, which needs the whole file at once; uploads are at most 10 MB
            storage.create(blob, content.readAllBytes());
            return key;
        } catch (IOException | com.google.cloud.storage.StorageException e) {
            throw new StorageException("Could not save the file", e);
        }
    }

    @Override
    public InputStream open(String storageKey) {
        Blob blob;
        try {
            blob = storage.get(bucket, requireKey(storageKey));
            if (blob == null) {
                throw new ResourceNotFoundException("The file is no longer available");
            }
            return Channels.newInputStream(blob.reader());
        } catch (com.google.cloud.storage.StorageException e) {
            if (e.getCode() == 404) {
                throw new ResourceNotFoundException("The file is no longer available");
            }
            throw new StorageException("Could not read the file", e);
        }
    }

    @Override
    public void delete(String storageKey) {
        String key = requireKey(storageKey);
        try {
            storage.delete(bucket, key);
        } catch (com.google.cloud.storage.StorageException e) {
            log.warn("Could not delete the stored file {}: {}", key, e.getMessage());
        }
    }

    private static String requireKey(String key) {
        if (key == null || !KEY.matcher(key).matches()) {
            throw new IllegalArgumentException("Invalid storage key");
        }
        return key;
    }
}
