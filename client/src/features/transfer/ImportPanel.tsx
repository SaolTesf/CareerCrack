import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiError, type FieldErrors } from "../../api/client";
import { IMPORT_STATUSES } from "../../shared/constants";
import { errorMessage } from "../../shared/errorText";
import { FieldError, StatusBadge, saveBlob } from "../../shared/ui/Shared";
import { importService } from "./api";
import { useUploadImport } from "./queries";
import { csvRows, skippedRows } from "./rows";

const LIMIT = 10 * 1024 * 1024;

export function ImportPanel({
  onError,
}: {
  onError: (message: string) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const uploadImport = useUploadImport();
  const result = uploadImport.data;
  const uploading = uploadImport.isPending;
  const downloadTemplate = async (format: string) => {
    try {
      saveBlob(
        await importService.template(format),
        `applications-template.${format.toLowerCase()}`,
      );
    } catch (e) {
      onError(errorMessage(e));
    }
  };
  const upload = async (event: FormEvent) => {
    event.preventDefault();
    setErrors({});
    // the last import's result goes as soon as the next file is sent
    uploadImport.reset();
    if (!file) {
      setErrors({ file: "Choose a CSV or XLSX file." });
      return;
    }
    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      setErrors({
        file: "Only .csv and .xlsx files are supported. Old .xls files are not supported.",
      });
      return;
    }
    if (file.size > LIMIT) {
      setErrors({ file: "The file is too large (limit 10 MB)." });
      return;
    }
    if (/\.csv$/i.test(file.name)) {
      try {
        const rows = csvRows(await file.text());
        if (rows > 1001) {
          setErrors({
            file: "The file has more than 1000 rows. Split it into smaller files.",
          });
          return;
        }
      } catch {
        /* The API will report unreadable content. */
      }
    }
    const body = new FormData();
    body.append("file", file);
    body.append("skipDuplicates", String(skipDuplicates));
    try {
      await uploadImport.mutateAsync(body);
      setFile(null);
    } catch (e) {
      const fieldErrors = e instanceof ApiError ? e.fieldErrors : null;
      setErrors(fieldErrors || {});
      if (!fieldErrors) onError(errorMessage(e));
    }
  };
  return (
    <article className="im-panel">
      <h2>Import applications</h2>
      <p>
        Import CSV or Excel worksheets using the required template headers.
        Company and Role title are required.
      </p>
      <div className="tr-actions">
        <button className="cc-button" onClick={() => downloadTemplate("CSV")}>
          CSV template
        </button>
        <button className="cc-button" onClick={() => downloadTemplate("XLSX")}>
          Excel template
        </button>
      </div>
      <p className="im-help">
        CSV or XLSX only (old .xls files are unsupported); maximum 10 MB and
        1000 data rows. The first row contains headers. Optional columns include
        Status, salary, currency, work mode, dates, source and notes. Unknown
        columns are ignored and reported. Duplicate applications are matched by
        company, role and applied date.
      </p>
      <form className="im-import-form" onSubmit={upload}>
        <label>
          File
          <input
            className="cc-input"
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <FieldError errors={errors} name="file" />
        </label>
        <label className="im-check">
          <input
            type="checkbox"
            checked={skipDuplicates}
            onChange={(e) => setSkipDuplicates(e.target.checked)}
          />
          Skip duplicates
        </label>
        <button className="cc-button primary" disabled={uploading}>
          {uploading ? "Importing…" : "Import file"}
        </button>
      </form>
      {result && (
        <div className="im-result">
          <h3>Import complete</h3>
          <div className="im-summary">
            <span>
              <strong>{result.importedRows || 0}</strong> imported
            </span>
            <span>
              <strong>{skippedRows(result)}</strong> skipped
            </span>
            <span>
              <strong>{result.failedRows || 0}</strong> failed
            </span>
            <StatusBadge status={result.status} items={IMPORT_STATUSES} />
          </div>
          {result.errorReport && (
            <pre className="im-report">{result.errorReport}</pre>
          )}
          <Link className="cc-button primary" to="/applications">
            View applications
          </Link>
        </div>
      )}
    </article>
  );
}
