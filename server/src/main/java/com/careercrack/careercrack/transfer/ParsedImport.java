package com.careercrack.careercrack.transfer;

import com.careercrack.careercrack.transfer.dto.ApplicationImportRow;
import java.util.List;

/** What a reader found in a file: the data rows, and the headers it did not recognise (they are ignored). */
public record ParsedImport(List<ApplicationImportRow> rows, List<String> ignoredColumns) {}
