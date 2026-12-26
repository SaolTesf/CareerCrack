import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { exportService } from "../../services/exportService";
import { importService } from "../../services/importService";
import { formatInstant } from "../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  FieldError,
  Modal,
  Pagination,
  Spinner,
  StatusBadge,
  saveBlob,
} from "../Shared/Shared";
import { IMPORT_STATUSES } from "../../constants/tracker";
import "./tracker.css";

const LIMIT = 10 * 1024 * 1024;
const errText = (error) =>
  error?.message || "Something went wrong. Please try again.";
const skippedRows = (job) =>
  Math.max(
    0,
    (job.totalRows || 0) - (job.importedRows || 0) - (job.failedRows || 0),
  );
const csvRows = (text) => {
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

export default function ImportExport() {
  const [file, setFile] = useState(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [page, setPage] = useState(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [undoMessage, setUndoMessage] = useState("");
  const load = useCallback(() => {
    setLoading(true);
    importService
      .list({ page: pageIndex, size: 20 })
      .then(setPage)
      .catch((e) => setError(errText(e)))
      .finally(() => setLoading(false));
  }, [pageIndex]);
  useEffect(() => {
    load();
  }, [load]);
  const downloadTemplate = async (format) => {
    try {
      saveBlob(
        await importService.template(format),
        `applications-template.${format.toLowerCase()}`,
      );
    } catch (e) {
      setError(errText(e));
    }
  };
  const downloadExport = async (format) => {
    try {
      saveBlob(
        await exportService.applications(format),
        `applications.${format.toLowerCase()}`,
      );
    } catch (e) {
      setError(errText(e));
    }
  };
  const downloadBackup = async () => {
    try {
      saveBlob(await exportService.backup(), "careercrack-backup.json");
    } catch (e) {
      setError(errText(e));
    }
  };
  const upload = async (event) => {
    event.preventDefault();
    setErrors({});
    setResult(null);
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
    setUploading(true);
    try {
      const job = await importService.upload(body);
      setResult(job);
      setFile(null);
      load();
    } catch (e) {
      setErrors(e.fieldErrors || {});
      if (!e.fieldErrors) setError(errText(e));
    } finally {
      setUploading(false);
    }
  };
  const undo = async (job) => {
    try {
      const response = await importService.undo(job.id);
      setUndoMessage(
        `Undo complete. ${response?.deletedApplications ?? job.importedRows ?? 0} applications deleted.`,
      );
      load();
    } catch (e) {
      setError(errText(e));
    }
  };
  const viewReport = async (job) => {
    try {
      setReport(await importService.getById(job.id));
    } catch (e) {
      setError(errText(e));
    }
  };
  return (
    <main className="im-page tr-page">
      <header className="tr-header">
        <div>
          <h1>Import / Export</h1>
          <p>Move application data in and out of CareerCrack.</p>
        </div>
      </header>
      {error && (
        <div className="tr-alert">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
      {undoMessage && (
        <div className="im-success">
          {undoMessage}
          <button onClick={() => setUndoMessage("")}>×</button>
        </div>
      )}
      <section className="im-grid">
        <article className="im-panel">
          <h2>Import applications</h2>
          <p>
            Import CSV or Excel worksheets using the required template headers.
            Company and Role title are required.
          </p>
          <div className="tr-actions">
            <button
              className="cc-button"
              onClick={() => downloadTemplate("CSV")}
            >
              CSV template
            </button>
            <button
              className="cc-button"
              onClick={() => downloadTemplate("XLSX")}
            >
              Excel template
            </button>
          </div>
          <p className="im-help">
            CSV or XLSX only (old .xls files are unsupported); maximum 10 MB and
            1000 data rows. The first row contains headers. Optional columns
            include Status, salary, currency, work mode, dates, source and
            notes. Unknown columns are ignored and reported. Duplicate
            applications are matched by company, role and applied date.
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
        <article className="im-panel im-export">
          <h2>Export</h2>
          <p>
            Download your applications or a full account backup. Exported data
            can be imported again.
          </p>
          <button className="cc-button" onClick={() => downloadExport("CSV")}>
            Download applications (CSV)
          </button>
          <button className="cc-button" onClick={() => downloadExport("XLSX")}>
            Download applications (Excel)
          </button>
          <button className="cc-button primary" onClick={downloadBackup}>
            Download full backup (JSON)
          </button>
          <small>
            The backup includes companies, contacts, applications, events, notes
            and document details, but not document files.
          </small>
        </article>
      </section>
      <section className="im-history">
        <div className="tr-section-head">
          <h2>Import history</h2>
        </div>
        {loading ? (
          <Spinner label="Loading import history…" />
        ) : (
          <div className="tr-table-wrap">
            <table className="tr-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Imported</th>
                  <th>Skipped</th>
                  <th>Failed</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(page?.content || []).map((job) => (
                  <tr key={job.id}>
                    <td>{job.fileName}</td>
                    <td>{formatInstant(job.createdAt)}</td>
                    <td>
                      <StatusBadge
                        status={job.status}
                        items={IMPORT_STATUSES}
                      />
                    </td>
                    <td>{job.importedRows || 0}</td>
                    <td>{skippedRows(job)}</td>
                    <td>{job.failedRows || 0}</td>
                    <td className="tr-row-actions">
                      <button
                        className="cc-button"
                        onClick={() => viewReport(job)}
                      >
                        View report
                      </button>
                      <ConfirmButton
                        onConfirm={() => undo(job)}
                        message={`This deletes all ${job.importedRows || 0} applications created by this import, including any you edited or moved since. Companies it created are kept.`}
                      />
                    </td>
                  </tr>
                ))}
                {!page?.content?.length && (
                  <tr>
                    <td colSpan="7">
                      <EmptyState title="No imports yet" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={page}
          onPageChange={setPageIndex}
          onSizeChange={() => {}}
          sizes={[20]}
        />
      </section>
      {report && (
        <Modal
          title={`Import report — ${report.fileName}`}
          onClose={() => setReport(null)}
          wide
        >
          <div className="im-summary">
            <StatusBadge status={report.status} items={IMPORT_STATUSES} />
            <span>{report.importedRows || 0} imported</span>
            <span>{skippedRows(report)} skipped</span>
            <span>{report.failedRows || 0} failed</span>
          </div>
          {report.errorReport ? (
            <pre className="im-report">{report.errorReport}</pre>
          ) : (
            <EmptyState title="No row errors" />
          )}
        </Modal>
      )}
    </main>
  );
}
