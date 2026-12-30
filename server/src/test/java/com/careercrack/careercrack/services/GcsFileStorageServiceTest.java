package com.careercrack.careercrack.services;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.AdditionalMatchers.aryEq;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import com.careercrack.careercrack.common.StorageException;
import com.careercrack.careercrack.config.StorageProperties;
import com.google.cloud.storage.BlobInfo;
import com.google.cloud.storage.Storage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class GcsFileStorageServiceTest {

    @Test
    void storesTheStreamUnderARandomUuidKey() {
        Storage storage = mock(Storage.class);
        StorageProperties properties = new StorageProperties();
        properties.setBucket("careercrack-documents");
        GcsFileStorageService service = new GcsFileStorageService(properties, storage);
        ByteArrayInputStream content = new ByteArrayInputStream(new byte[] {1, 2, 3});

        String key = service.store(content);

        assertDoesNotThrow(() -> UUID.fromString(key));
        verify(storage).create(any(BlobInfo.class), aryEq(new byte[] {1, 2, 3}));
    }

    @Test
    void reportsAFileThatCannotBeReadAsAStorageFailure() {
        Storage storage = mock(Storage.class);
        StorageProperties properties = new StorageProperties();
        properties.setBucket("careercrack-documents");
        GcsFileStorageService service = new GcsFileStorageService(properties, storage);
        InputStream unreadable = new InputStream() {
            @Override
            public int read() throws IOException {
                throw new IOException("the upload is gone");
            }
        };

        assertThrows(StorageException.class, () -> service.store(unreadable));
        verifyNoInteractions(storage);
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
