package com.careercrack.careercrack.services;

import com.careercrack.careercrack.config.StorageProperties;
import com.google.cloud.storage.BlobInfo;
import com.google.cloud.storage.Storage;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

class GcsFileStorageServiceTest {

    @Test
    void storesTheStreamUnderARandomUuidKey() {
        Storage storage = mock(Storage.class);
        StorageProperties properties = new StorageProperties();
        properties.setBucket("careercrack-documents");
        GcsFileStorageService service = new GcsFileStorageService(properties, storage);
        ByteArrayInputStream content = new ByteArrayInputStream(new byte[]{1, 2, 3});

        String key = service.store(content);

        assertDoesNotThrow(() -> UUID.fromString(key));
        verify(storage).create(any(BlobInfo.class), same(content));
    }

    @Test
    void rejectsNonUuidKeysWithoutCallingCloudStorage() {
        Storage storage = mock(Storage.class);
        StorageProperties properties = new StorageProperties();
        properties.setBucket("careercrack-documents");
        GcsFileStorageService service = new GcsFileStorageService(properties, storage);

        assertThrows(IllegalArgumentException.class, () -> service.open("../private-file"));
        assertThrows(IllegalArgumentException.class, () -> service.delete("../private-file"));
        verifyNoInteractions(storage);
    }
}
