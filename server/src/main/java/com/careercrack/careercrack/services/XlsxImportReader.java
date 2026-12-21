package com.careercrack.careercrack.services;

import com.careercrack.careercrack.dtos.ApplicationImportRow;
import com.careercrack.careercrack.exceptions.BadRequestException;
import com.careercrack.careercrack.utils.SpreadsheetText;
import com.careercrack.careercrack.utils.Text;
import org.apache.poi.ooxml.POIXMLException;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Reads the first sheet of an .xlsx file. Dates are read as real dates and numbers as plain numbers,
 * so a salary typed as 120000 in Excel arrives as "120000" and not as "1.2E5". Formulas are never run:
 * a formula cell is read as the value Excel last stored for it.
 */
@Component
public class XlsxImportReader implements ImportReader {

    @Override
    public ParsedImport read(InputStream in, int maxRows) throws IOException {
        try (Workbook workbook = new XSSFWorkbook(in)) {
            Sheet sheet = workbook.getNumberOfSheets() == 0 ? null : workbook.getSheetAt(0);
            if (sheet == null || sheet.getPhysicalNumberOfRows() == 0) {
                throw new BadRequestException("The file is empty");
            }
            Row headerRow = sheet.getRow(sheet.getFirstRowNum());
            List<String> headers = new ArrayList<>();
            for (int i = 0; i < headerRow.getLastCellNum(); i++) {
                headers.add(cellText(headerRow.getCell(i)));
            }
            ImportHeaders.Mapping mapping = ImportHeaders.map(headers);

            List<ApplicationImportRow> rows = new ArrayList<>();
            for (int r = headerRow.getRowNum() + 1; r <= sheet.getLastRowNum(); r++) {
                Row sheetRow = sheet.getRow(r);
                if (sheetRow == null) {
                    continue;
                }
                ApplicationImportRow row = new ApplicationImportRow();
                // the row number as Excel shows it, which counts from 1
                row.setRowNumber(r + 1);
                boolean hasData = false;
                for (Map.Entry<Integer, ImportColumn> entry : mapping.columns().entrySet()) {
                    String value = SpreadsheetText.restore(Text.trimToNull(cellText(sheetRow.getCell(entry.getKey()))));
                    hasData = hasData || value != null;
                    entry.getValue().apply(row, value);
                }
                if (!hasData) {
                    continue;
                }
                if (rows.size() >= maxRows) {
                    throw new BadRequestException("The file has more than " + maxRows + " rows. Split it into smaller files.");
                }
                rows.add(row);
            }
            return new ParsedImport(rows, mapping.ignored());
        } catch (BadRequestException e) {
            throw e;
        } catch (IOException | POIXMLException | IllegalArgumentException e) {
            throw new BadRequestException("The Excel file could not be read. Save it as .xlsx (Excel Workbook) and try again.");
        }
    }

    static String cellText(Cell cell) {
        if (cell == null) {
            return null;
        }
        CellType type = cell.getCellType() == CellType.FORMULA ? cell.getCachedFormulaResultType() : cell.getCellType();
        return switch (type) {
            case STRING -> cell.getStringCellValue();
            case NUMERIC -> {
                if (DateUtil.isCellDateFormatted(cell)) {
                    yield cell.getLocalDateTimeCellValue().toLocalDate().toString();
                }
                yield BigDecimal.valueOf(cell.getNumericCellValue()).stripTrailingZeros().toPlainString();
            }
            case BOOLEAN -> String.valueOf(cell.getBooleanCellValue());
            // blank and error cells have no text
            default -> null;
        };
    }
}
