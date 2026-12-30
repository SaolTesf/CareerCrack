package com.careercrack.careercrack.document;

import java.io.InputStream;

/** A stored document ready to be sent to the browser. The receiver closes the stream. */
public record DocumentDownload(String fileName, String contentType, Long fileSize, InputStream content) {}
