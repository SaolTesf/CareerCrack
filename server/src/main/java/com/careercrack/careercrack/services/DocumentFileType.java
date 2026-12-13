package com.careercrack.careercrack.services;

import java.util.Locale;
import java.util.Optional;

/**
 * The kinds of file that can be uploaded, recognised by their first bytes. The browser's content type and the
 * file's extension are not trusted: a file counts only if its content matches.
 *
 * A DOCX is a ZIP file, and a ZIP's first bytes do not say what is inside, so any ZIP passes as DOCX here.
 * That is harmless: files are only ever downloaded as attachments, with the content type below, never opened by the server.
 */
public enum DocumentFileType {
    PDF("application/pdf", "pdf"),
    DOC("application/msword", "doc"),
    DOCX("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx");

    // the most bytes needed to tell the types apart
    public static final int HEADER_BYTES = 8;

    private final String contentType;
    private final String extension;

    DocumentFileType(String contentType, String extension) {
        this.contentType = contentType;
        this.extension = extension;
    }

    public String contentType() {
        return contentType;
    }

    public String extension() {
        return extension;
    }

    /** Recognises the type from the first bytes of a file. */
    public static Optional<DocumentFileType> detect(byte[] header) {
        if (startsWith(header, '%', 'P', 'D', 'F', '-')) {
            return Optional.of(PDF);
        }
        // the signature of the old Word format (an OLE2 compound file)
        if (startsWith(header, 0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1)) {
            return Optional.of(DOC);
        }
        // "PK" and two more bytes: the start of a ZIP file
        if (startsWith(header, 'P', 'K', 0x03, 0x04)) {
            return Optional.of(DOCX);
        }
        return Optional.empty();
    }

    /** The type a file name claims, from its extension (case does not matter). */
    public static Optional<DocumentFileType> fromFileName(String fileName) {
        if (fileName == null) {
            return Optional.empty();
        }
        int dot = fileName.lastIndexOf('.');
        if (dot < 0 || dot == fileName.length() - 1) {
            return Optional.empty();
        }
        String extension = fileName.substring(dot + 1).toLowerCase(Locale.ROOT);
        for (DocumentFileType type : values()) {
            if (type.extension.equals(extension)) {
                return Optional.of(type);
            }
        }
        return Optional.empty();
    }

    private static boolean startsWith(byte[] data, int... prefix) {
        if (data == null || data.length < prefix.length) {
            return false;
        }
        for (int i = 0; i < prefix.length; i++) {
            if ((data[i] & 0xFF) != prefix[i]) {
                return false;
            }
        }
        return true;
    }
}
