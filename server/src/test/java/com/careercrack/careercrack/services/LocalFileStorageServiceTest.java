package com.careercrack.careercrack.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.careercrack.careercrack.config.StorageProperties;
import com.careercrack.careercrack.exceptions.ResourceNotFoundException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LocalFileStorageServiceTest {

    private static final String UUID_PATTERN = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
    private static final byte[] CONTENT = "%PDF-1.7 hello".getBytes(StandardCharsets.US_ASCII);

    @TempDir
    Path tempDir;

    private Path root;
    private LocalFileStorageService storage;

    @BeforeEach
    void setUp() {
        root = tempDir.resolve("documents");
        StorageProperties properties = new StorageProperties();
        properties.setDirectory(root.toString());
        storage = new LocalFileStorageService(properties);
        storage.init();
    }

    @Test
    void initCreatesTheFolder() {
        assertThat(root).isDirectory();
    }

    @Test
    void storeSavesTheBytesUnderAGeneratedKeyWithNoExtension() throws IOException {
        String key = storage.store(new ByteArrayInputStream(CONTENT));

        assertThat(key).matches(UUID_PATTERN);
        assertThat(Files.readAllBytes(root.resolve(key))).isEqualTo(CONTENT);
        try (Stream<Path> files = Files.list(root)) {
            assertThat(files.count()).isEqualTo(1);
        }
    }

    @Test
    void everyStoreGetsItsOwnKey() {
        String first = storage.store(new ByteArrayInputStream(CONTENT));
        String second = storage.store(new ByteArrayInputStream(CONTENT));

        assertThat(first).isNotEqualTo(second);
    }

    @Test
    void openReadsWhatWasStored() throws IOException {
        String key = storage.store(new ByteArrayInputStream(CONTENT));

        try (InputStream in = storage.open(key)) {
            assertThat(in.readAllBytes()).isEqualTo(CONTENT);
        }
    }

    @Test
    void openOfAMissingFileIsNotFound() {
        assertThatThrownBy(() -> storage.open("11111111-1111-1111-1111-111111111111"))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void deleteRemovesTheFile() {
        String key = storage.store(new ByteArrayInputStream(CONTENT));

        storage.delete(key);

        assertThat(root.resolve(key)).doesNotExist();
    }

    @Test
    void deleteOfAFileThatIsAlreadyGoneIsNotAnError() {
        storage.delete("11111111-1111-1111-1111-111111111111");
    }

    @Test
    void keysThatCouldPointOutsideTheFolderAreRefused() {
        List<String> badKeys = java.util.Arrays.asList(
                "../secret",
                "..",
                "a/b",
                "..\\secret",
                "",
                "not-a-key",
                "11111111-1111-1111-1111-11111111111",
                "/etc/passwd",
                null);
        for (String key : badKeys) {
            assertThatThrownBy(() -> storage.open(key)).isInstanceOf(IllegalArgumentException.class);
            assertThatThrownBy(() -> storage.delete(key)).isInstanceOf(IllegalArgumentException.class);
        }
    }
}
