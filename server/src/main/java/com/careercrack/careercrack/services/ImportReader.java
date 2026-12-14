package com.careercrack.careercrack.services;

import java.io.IOException;
import java.io.InputStream;

/** Turns an uploaded file into raw rows. One implementation per file format. */
public interface ImportReader {

    /**
     * Reads the whole file. The first row must be the headers. Blank rows are skipped, and a file with more than
     * maxRows data rows is refused. A file that cannot be read as this format is refused with a BadRequestException.
     */
    ParsedImport read(InputStream in, int maxRows) throws IOException;
}
