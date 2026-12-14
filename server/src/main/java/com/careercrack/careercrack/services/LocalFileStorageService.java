package com.careercrack.careercrack.services;

import com.careercrack.careercrack.config.StorageProperties;
import com.careercrack.careercrack.exceptions.ResourceNotFoundException;
import com.careercrack.careercrack.exceptions.StorageException;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Keeps files in one folder, each under a random UUID with no extension and no part of the user's file name.
 * Every key is checked before it becomes a path, so a bad key (even one read back from a tampered database)
 * can never point outside the folder.
 */
@Slf4j
@Service
@ConditionalOnProperty(prefix = "app.storage", name = "type", havingValue = "local", matchIfMissing = true)
public class LocalFileStorageService implements FileStorageService {

    private static final Pattern KEY = Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

    private final Path root;

    public LocalFileStorageService(StorageProperties properties) {
        this.root = Path.of(properties.getDirectory()).toAbsolutePath().normalize();
    }

    @PostConstruct
    void init() {
        try {
            Files.createDirectories(root);
            log.info("Uploaded documents are kept in {}", root);
        } catch (IOException e) {
            throw new StorageException("Could not create the documents folder " + root, e);
        }
    }

    @Override
    public String store(InputStream content) {
        String key = UUID.randomUUID().toString();
        Path target = pathFor(key);
        try {
            // fails instead of overwriting if the file somehow exists
            Files.copy(content, target);
        } catch (IOException e) {
            deleteQuietly(target);
            throw new StorageException("Could not save the file", e);
        }
        return key;
    }

    @Override
    public InputStream open(String storageKey) {
        try {
            return Files.newInputStream(pathFor(storageKey));
        } catch (NoSuchFileException e) {
            throw new ResourceNotFoundException("The file is no longer available");
        } catch (IOException e) {
            throw new StorageException("Could not read the file", e);
        }
    }

    @Override
    public void delete(String storageKey) {
        Path path = pathFor(storageKey);
        try {
            Files.deleteIfExists(path);
        } catch (IOException e) {
            // an orphaned file wastes space but breaks nothing, so do not fail the request over it
            log.warn("Could not delete the stored file {}: {}", storageKey, e.getMessage());
        }
    }

    private Path pathFor(String key) {
        if (key == null || !KEY.matcher(key).matches()) {
            throw new IllegalArgumentException("Invalid storage key");
        }
        Path path = root.resolve(key).normalize();
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("Invalid storage key");
        }
        return path;
    }

    private void deleteQuietly(Path path) {
        try {
            Files.deleteIfExists(path);
        } catch (IOException e) {
            log.warn("Could not remove the partly written file {}", path.getFileName());
        }
    }
}
