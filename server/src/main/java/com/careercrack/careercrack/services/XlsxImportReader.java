package com.careercrack.careercrack.services;

import com.careercrack.careercrack.dtos.ApplicationImportRow;
import com.careercrack.careercrack.exceptions.BadRequestException;
import com.careercrack.careercrack.utils.SpreadsheetText;
import com.careercrack.careercrack.utils.Text;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.net.URI;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.xml.parsers.ParserConfigurationException;
import org.apache.commons.compress.archivers.zip.ZipArchiveEntry;
import org.apache.commons.compress.archivers.zip.ZipArchiveInputStream;
import org.apache.poi.ss.SpreadsheetVersion;
import org.apache.poi.ss.usermodel.BuiltinFormats;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.util.XMLHelper;
import org.springframework.stereotype.Component;
import org.xml.sax.Attributes;
import org.xml.sax.InputSource;
import org.xml.sax.SAXException;
import org.xml.sax.XMLReader;
import org.xml.sax.helpers.DefaultHandler;
import org.xml.sax.helpers.XMLFilterImpl;

/**
 * Reads the first sheet of an .xlsx file, one row at a time. Dates are read as real dates and numbers as plain numbers,
 * so a salary typed as 120000 in Excel arrives as "120000" and not as "1.2E5". Formulas are never run:
 * a formula cell is read as the value Excel last stored for it.
 * <p>
 * An .xlsx file is a zip archive of XML parts, so a small upload can unpack into gigabytes. Unpacking stops at a limit,
 * and no part is ever turned into a tree in memory, which would need many times the size of the XML.
 */
@Component
public class XlsxImportReader implements ImportReader {

    private static final int MAX_UNPACKED_BYTES = 20 * 1024 * 1024;
    // many cells can point at one shared text, so the text that is kept is limited as well
    private static final int MAX_KEPT_CHARACTERS = 12 * 1024 * 1024;
    // for elements, attributes and namespaces together; a spreadsheet uses a few hundred
    private static final int MAX_DIFFERENT_NAMES = 2_000;
    // real files have ten or twenty namespaces in scope at once
    private static final int MAX_NAMESPACES_IN_SCOPE = 200;
    // part names are short, and a number format in Excel has at most 255 characters
    private static final int MAX_TARGET_LENGTH = 1_000;
    private static final int MAX_FORMAT_LENGTH = 255;
    // a workbook has a few links per sheet. Each is kept with the folder it sits in, which can be a long one
    private static final int MAX_LINKS = 10_000;
    // Excel allows a few hundred formats of one's own, and each one in use is looked through once
    private static final int MAX_OWN_FORMATS = 1_000;

    private static final String TOO_LARGE = "The Excel file is too large when unpacked. "
            + "Remove pictures and sheets you do not need, or split it into smaller files.";
    private static final String UNREADABLE =
            "The Excel file could not be read. Save it as .xlsx (Excel Workbook) and try again.";

    private static final String MAIN_NAMESPACE = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static final String LINKS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    // Excel writes characters that XML cannot hold as _x000D_ and the like
    private static final Pattern ESCAPED_CHARACTER = Pattern.compile("_x([0-9A-Fa-f]{4})_");

    @Override
    public ParsedImport read(InputStream in, int maxRows) {
        try {
            return readFirstSheet(unpack(in), maxRows);
        } catch (BadRequestException e) {
            throw e;
        } catch (IOException | SAXException | ParserConfigurationException | RuntimeException e) {
            throw new BadRequestException(UNREADABLE);
        }
    }

    // every part of the archive by its name. Counts what actually comes out, because the sizes written inside can say
    // anything
    private static Map<String, byte[]> unpack(InputStream in) throws IOException {
        Map<String, byte[]> parts = new HashMap<>();
        int room = MAX_UNPACKED_BYTES;
        // not java.util.zip, which cannot read some files that spreadsheet libraries write
        try (ZipArchiveInputStream zip = new ZipArchiveInputStream(in)) {
            for (ZipArchiveEntry entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry()) {
                // the only two ways an .xlsx packs its parts. Some old ones keep the processor busy for a long time
                // and give nothing out, which the size limit below cannot see
                if (entry.getMethod() != ZipArchiveEntry.STORED && entry.getMethod() != ZipArchiveEntry.DEFLATED) {
                    throw new BadRequestException(UNREADABLE);
                }
                byte[] content = zip.readNBytes(room + 1);
                room -= content.length;
                if (room < 0) {
                    throw new BadRequestException(TOO_LARGE);
                }
                // some older tools write backslashes in names, or a slash in front
                String name = entry.getName().replace('\\', '/');
                parts.put((name.startsWith("/") ? name.substring(1) : name).toLowerCase(Locale.ROOT), content);
            }
        }
        return parts;
    }

    private static ParsedImport readFirstSheet(Map<String, byte[]> parts, int maxRows)
            throws IOException, SAXException, ParserConfigurationException {
        String workbookPart = relationships(parts, "").partOfType(LINKS + "/officeDocument");
        Relationships links = relationships(parts, workbookPart);

        WorkbookInfo workbook = new WorkbookInfo();
        parse(parts, workbookPart, workbook);
        if (workbook.firstSheet == null) {
            throw new BadRequestException("The file is empty");
        }

        SharedStringList sharedStrings = new SharedStringList();
        DateStyles styles = new DateStyles();
        // a workbook without any text has no table of shared strings, and one without formatting no styles
        String stringsPart = links.partOfTypeOrNull(LINKS + "/sharedStrings");
        if (stringsPart != null) {
            parse(parts, stringsPart, sharedStrings);
        }
        String stylesPart = links.partOfTypeOrNull(LINKS + "/styles");
        if (stylesPart != null) {
            parse(parts, stylesPart, styles);
        }

        SheetRows rows = new SheetRows(sharedStrings.strings, styles.dates, workbook.date1904, maxRows);
        parse(parts, links.part(workbook.firstSheet), rows);
        return rows.result();
    }

    private static void parse(Map<String, byte[]> parts, String name, DefaultHandler handler)
            throws IOException, SAXException, ParserConfigurationException {
        byte[] content = parts.get(name.toLowerCase(Locale.ROOT));
        if (content == null) {
            throw new BadRequestException(UNREADABLE);
        }
        // POI's parser settings: no document type declarations and nothing loaded from outside the file
        XMLReader safe = XMLHelper.newXMLReader();
        XMLReader parser = new NameLimit(safe);
        parser.setEntityResolver(safe.getEntityResolver());
        parser.setContentHandler(handler);
        parser.setErrorHandler(handler);
        parser.parse(new InputSource(new ByteArrayInputStream(content)));
    }

    /**
     * The parser remembers every different name it meets, so a part made of endless new ones would fill the memory
     * however little of it is kept here. This stops long before that. It also limits how many namespaces are in scope,
     * because some JDKs search all of them for every element. How deep elements go, how many attributes one has and
     * how long a name is are limited by the JDK's own defaults.
     */
    private static final class NameLimit extends XMLFilterImpl {
        private final Set<String> names = new HashSet<>();
        private int namespacesInScope;

        private NameLimit(XMLReader parser) {
            super(parser);
        }

        @Override
        public void startElement(String uri, String name, String qName, Attributes attributes) throws SAXException {
            meet(qName);
            for (int i = 0; i < attributes.getLength(); i++) {
                meet(attributes.getQName(i));
            }
            super.startElement(uri, name, qName, attributes);
        }

        @Override
        public void startPrefixMapping(String prefix, String uri) throws SAXException {
            meet(prefix);
            meet(uri);
            if (++namespacesInScope > MAX_NAMESPACES_IN_SCOPE) {
                throw new BadRequestException(UNREADABLE);
            }
            super.startPrefixMapping(prefix, uri);
        }

        @Override
        public void endPrefixMapping(String prefix) throws SAXException {
            namespacesInScope--;
            super.endPrefixMapping(prefix);
        }

        @Override
        public void processingInstruction(String target, String data) throws SAXException {
            meet(target);
            super.processingInstruction(target, data);
        }

        private void meet(String name) {
            if (names.add(name) && names.size() > MAX_DIFFERENT_NAMES) {
                throw new BadRequestException(UNREADABLE);
            }
        }
    }

    // the parts another part points to; the file "" stands for the archive itself
    private static Relationships relationships(Map<String, byte[]> parts, String source)
            throws IOException, SAXException, ParserConfigurationException {
        int name = source.lastIndexOf('/') + 1;
        Relationships relationships = new Relationships(source);
        parse(parts, source.substring(0, name) + "_rels/" + source.substring(name) + ".rels", relationships);
        return relationships;
    }

    private static final class Relationships extends DefaultHandler {
        private final String source;
        private final Map<String, String> partsById = new HashMap<>();
        private final Map<String, String> partsByType = new HashMap<>();
        private int links;

        private Relationships(String source) {
            this.source = source;
        }

        @Override
        public void startElement(String uri, String name, String qName, Attributes attributes) {
            if (name.equals("Relationship") && !"External".equals(attributes.getValue("TargetMode"))) {
                if (++links > MAX_LINKS) {
                    throw new BadRequestException(UNREADABLE);
                }
                String target = attributes.getValue("Target").replace('\\', '/');
                // working out where a very long one leads takes time that grows with the square of its length
                if (target.length() > MAX_TARGET_LENGTH) {
                    throw new BadRequestException(UNREADABLE);
                }
                // a target is relative to the folder of the part it belongs to
                String part = URI.create("/" + source).resolve(target).getPath().substring(1);
                partsById.put(attributes.getValue("Id"), part);
                partsByType.putIfAbsent(attributes.getValue("Type"), part);
            }
        }

        private String part(String id) {
            return required(partsById.get(id));
        }

        private String partOfType(String type) {
            return required(partsByType.get(type));
        }

        private String partOfTypeOrNull(String type) {
            return partsByType.get(type);
        }

        private static String required(String part) {
            if (part == null) {
                throw new BadRequestException(UNREADABLE);
            }
            return part;
        }
    }

    /** Which sheet comes first, and whether days are counted from 1904 as older Mac versions of Excel do. */
    private static final class WorkbookInfo extends DefaultHandler {
        private String firstSheet;
        private boolean date1904;

        @Override
        public void startElement(String uri, String name, String qName, Attributes attributes) {
            // Excel adds elements of its own with these names, in other namespaces
            if (!uri.equals(MAIN_NAMESPACE)) {
                return;
            }
            if (name.equals("workbookPr")) {
                String value = attributes.getValue("date1904");
                date1904 = "1".equals(value) || "true".equals(value);
            } else if (name.equals("sheet") && firstSheet == null) {
                firstSheet = attributes.getValue(LINKS, "id");
            }
        }
    }

    /** The texts that cells refer to by their position in this list. */
    private static final class SharedStringList extends DefaultHandler {
        private final List<String> strings = new ArrayList<>();
        private final StringBuilder content = new StringBuilder();
        private boolean inEntry;
        private boolean collecting;
        private boolean phonetic;

        @Override
        public void startElement(String uri, String name, String qName, Attributes attributes) {
            if (!uri.equals(MAIN_NAMESPACE)) {
                return;
            }
            switch (name) {
                case "si" -> {
                    // no spreadsheet puts one entry inside another, and every closing tag would keep one more copy
                    if (inEntry) {
                        throw new BadRequestException(UNREADABLE);
                    }
                    inEntry = true;
                    content.setLength(0);
                }
                // how a Japanese name is pronounced, which is not part of the text
                case "rPh" -> phonetic = true;
                case "t" -> collecting = !phonetic;
                default -> {}
            }
        }

        @Override
        public void characters(char[] characters, int start, int length) {
            if (collecting) {
                content.append(characters, start, length);
            }
        }

        @Override
        public void endElement(String uri, String name, String qName) {
            if (!uri.equals(MAIN_NAMESPACE)) {
                return;
            }
            switch (name) {
                case "t" -> collecting = false;
                case "rPh" -> phonetic = false;
                case "si" -> {
                    inEntry = false;
                    strings.add(content.toString());
                }
                default -> {}
            }
        }
    }

    /** The cell styles that show a number as a date, by their position in the style list. */
    private static final class DateStyles extends DefaultHandler {
        private final Set<Integer> dates = new HashSet<>();
        private final Map<Integer, String> ownFormats = new HashMap<>();
        private final Map<Integer, Boolean> checked = new HashMap<>();
        private boolean inCellStyles;
        private int position;

        @Override
        public void startElement(String uri, String name, String qName, Attributes attributes) {
            if (!uri.equals(MAIN_NAMESPACE)) {
                return;
            }
            if (name.equals("numFmt")) {
                ownFormats.put(number(attributes, "numFmtId"), attributes.getValue("formatCode"));
                if (ownFormats.size() > MAX_OWN_FORMATS) {
                    throw new BadRequestException(UNREADABLE);
                }
            } else if (name.equals("cellXfs")) {
                inCellStyles = true;
            } else if (inCellStyles && name.equals("xf")) {
                // many styles use one format, and checking it reads all of it, so each is checked once
                if (checked.computeIfAbsent(number(attributes, "numFmtId"), this::showsADate)) {
                    dates.add(position);
                }
                position++;
            }
        }

        private boolean showsADate(int format) {
            String code =
                    ownFormats.containsKey(format) ? ownFormats.get(format) : BuiltinFormats.getBuiltinFormat(format);
            return (code == null || code.length() <= MAX_FORMAT_LENGTH) && DateUtil.isADateFormat(format, code);
        }

        @Override
        public void endElement(String uri, String name, String qName) {
            if (uri.equals(MAIN_NAMESPACE) && name.equals("cellXfs")) {
                inCellStyles = false;
            }
        }
    }

    private static int number(Attributes attributes, String name) {
        String value = attributes.getValue(name);
        return value == null ? 0 : Integer.parseInt(value);
    }

    /** Collects the rows while the parser walks through the sheet. The first row holds the headers. */
    private static final class SheetRows extends DefaultHandler {
        private final List<String> sharedStrings;
        private final Set<Integer> dateStyles;
        private final boolean date1904;
        private final int maxRows;

        private final List<ApplicationImportRow> rows = new ArrayList<>();
        private ImportHeaders.Mapping mapping;
        private int keptCharacters;

        // the row being read: column (from 0) to text
        private final TreeMap<Integer, String> cells = new TreeMap<>();
        private int rowNumber;

        // the cell being read
        private final StringBuilder content = new StringBuilder();
        private int column;
        private String type;
        private int style;
        private boolean formula;
        private boolean hasContent;
        private boolean collecting;
        private boolean phonetic;
        private boolean inRow;
        private boolean inCell;

        private SheetRows(List<String> sharedStrings, Set<Integer> dateStyles, boolean date1904, int maxRows) {
            this.sharedStrings = sharedStrings;
            this.dateStyles = dateStyles;
            this.date1904 = date1904;
            this.maxRows = maxRows;
        }

        private ParsedImport result() {
            if (mapping == null) {
                throw new BadRequestException("The file is empty");
            }
            return new ParsedImport(rows, mapping.ignored());
        }

        @Override
        public void startElement(String uri, String name, String qName, Attributes attributes) {
            if (!uri.equals(MAIN_NAMESPACE)) {
                return;
            }
            switch (name) {
                case "row" -> {
                    // no spreadsheet puts a row in a row or a cell in a cell, and every closing tag would read the
                    // same cells again and keep another copy of their text
                    if (inRow) {
                        throw new BadRequestException(UNREADABLE);
                    }
                    inRow = true;
                    String number = attributes.getValue("r");
                    rowNumber = number == null ? rowNumber + 1 : Integer.parseInt(number);
                    column = -1;
                    cells.clear();
                }
                case "c" -> {
                    if (inCell) {
                        throw new BadRequestException(UNREADABLE);
                    }
                    inCell = true;
                    String reference = attributes.getValue("r");
                    column = reference == null ? column + 1 : columnOf(reference);
                    if (column >= SpreadsheetVersion.EXCEL2007.getMaxColumns()) {
                        throw new BadRequestException(UNREADABLE);
                    }
                    type = attributes.getValue("t") == null ? "n" : attributes.getValue("t");
                    style = number(attributes, "s");
                    formula = false;
                    hasContent = false;
                    content.setLength(0);
                }
                case "f" -> formula = true;
                case "rPh" -> phonetic = true;
                // the value of a cell, or a piece of text written inside the cell
                case "v", "t" -> {
                    collecting = !phonetic;
                    hasContent = hasContent || collecting;
                }
                default -> {}
            }
        }

        @Override
        public void characters(char[] characters, int start, int length) {
            if (collecting) {
                content.append(characters, start, length);
            }
        }

        @Override
        public void endElement(String uri, String name, String qName) {
            if (!uri.equals(MAIN_NAMESPACE)) {
                return;
            }
            switch (name) {
                case "v", "t" -> collecting = false;
                case "rPh" -> phonetic = false;
                case "c" -> {
                    inCell = false;
                    keepCell();
                }
                case "row" -> {
                    inRow = false;
                    if (mapping == null) {
                        readHeaders();
                    } else {
                        readRow();
                    }
                }
                default -> {}
            }
        }

        private void keepCell() {
            if (mapping != null && !mapping.columns().containsKey(column)) {
                return;
            }
            String text = cellText();
            if (text == null) {
                return;
            }
            keptCharacters += text.length();
            if (keptCharacters > MAX_KEPT_CHARACTERS) {
                throw new BadRequestException(TOO_LARGE);
            }
            cells.put(column, text);
        }

        private String cellText() {
            // a cell that only has formatting
            if (!hasContent && !formula && type.equals("n")) {
                return null;
            }
            String value = content.toString();
            return switch (type) {
                case "s" -> hasContent ? decode(sharedStrings.get(Integer.parseInt(value))) : null;
                case "str", "inlineStr" -> decode(value);
                case "n" -> numberText(value.isEmpty() ? 0 : Double.parseDouble(value));
                case "b" -> String.valueOf(value.equals("1"));
                case "e" -> null;
                default -> throw new BadRequestException(UNREADABLE);
            };
        }

        private static String decode(String text) {
            if (!text.contains("_x")) {
                return text;
            }
            return ESCAPED_CHARACTER
                    .matcher(text)
                    .replaceAll(found ->
                            Matcher.quoteReplacement(String.valueOf((char) Integer.parseInt(found.group(1), 16))));
        }

        private String numberText(double value) {
            if (dateStyles.contains(style) && DateUtil.isValidExcelDate(value)) {
                return DateUtil.getLocalDateTime(value, date1904).toLocalDate().toString();
            }
            return BigDecimal.valueOf(value).stripTrailingZeros().toPlainString();
        }

        private void readHeaders() {
            List<String> headers = new ArrayList<>();
            int last = cells.isEmpty() ? -1 : cells.lastKey();
            for (int i = 0; i <= last; i++) {
                headers.add(cells.get(i));
            }
            mapping = ImportHeaders.map(headers);
        }

        private void readRow() {
            ApplicationImportRow row = new ApplicationImportRow();
            // the row number as Excel shows it, which counts from 1
            row.setRowNumber(rowNumber);
            boolean hasData = false;
            for (Map.Entry<Integer, ImportColumn> entry : mapping.columns().entrySet()) {
                String value = SpreadsheetText.restore(Text.trimToNull(cells.get(entry.getKey())));
                hasData = hasData || value != null;
                entry.getValue().apply(row, value);
            }
            if (!hasData) {
                return;
            }
            if (rows.size() >= maxRows) {
                throw new BadRequestException(
                        "The file has more than " + maxRows + " rows. Split it into smaller files.");
            }
            rows.add(row);
        }

        // the letters of a reference such as AB12, as a column counted from 0
        private static int columnOf(String reference) {
            int column = 0;
            for (int i = 0; i < reference.length() && reference.charAt(i) >= 'A' && reference.charAt(i) <= 'Z'; i++) {
                column = column * 26 + reference.charAt(i) - 'A' + 1;
                if (column > SpreadsheetVersion.EXCEL2007.getMaxColumns()) {
                    break;
                }
            }
            return column - 1;
        }
    }
}
