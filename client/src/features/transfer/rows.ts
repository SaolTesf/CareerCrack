import type { ImportJob } from "./api";

// rows that were neither imported nor failed: duplicates
export const skippedRows = (job: ImportJob) =>
  Math.max(
    0,
    (job.totalRows || 0) - (job.importedRows || 0) - (job.failedRows || 0),
  );

// the lines of a CSV file, where a line break inside quotes does not end its row
export const csvRows = (text: string) => {
  let rows = 1;
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '"') {
      if (quoted && text[i + 1] === '"') i += 1;
      else quoted = !quoted;
    } else if (text[i] === "\n" && !quoted) rows += 1;
  }
  return text.endsWith("\n") ? rows - 1 : rows;
};
