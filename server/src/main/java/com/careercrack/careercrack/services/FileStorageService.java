package com.careercrack.careercrack.services;

import java.io.InputStream;

/**
 * Where uploaded files are kept. LocalFileStorageService and GcsFileStorageService implement this contract so storage
 * can be selected by configuration without changing document handling.
 *
 * The key is generated here, never by the caller, so a user can never choose where a file is written.
 */
public interface FileStorageService {

    /** Saves the bytes and returns the key that finds them again. */
    String store(InputStream content);

    /** Opens a stored file for reading. The caller closes the stream. */
    InputStream open(String storageKey);

    /** Deletes a stored file. A file that is already gone is not an error. */
    void delete(String storageKey);
}
