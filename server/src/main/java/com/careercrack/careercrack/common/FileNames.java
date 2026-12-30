package com.careercrack.careercrack.common;

public final class FileNames {

    private FileNames() {}

    /** The name of an uploaded file as it may be kept: without folders or control characters. A 400 if none is left. */
    public static String clean(String original) {
        String name = original == null ? "" : original;
        name = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
        name = name.replaceAll("[\\p{Cntrl}\\u2028\\u2029]+", "").strip();
        if (name.isEmpty()) {
            throw new BadRequestException("The file has no name");
        }
        return name;
    }
}
