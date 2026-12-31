import { useState } from "react";
import { IMPORT_STATUSES } from "../../shared/constants";
import { errorMessage } from "../../shared/errorText";
import {
  EmptyState,
  Modal,
  Pagination,
  StatusBadge,
  saveBlob,
} from "../../shared/ui/Shared";
import { useAlert } from "../../shared/useAlert";
import { exportService, type ImportJob } from "./api";
import { ImportHistory } from "./ImportHistory";
import { ImportPanel } from "./ImportPanel";
import { useImportReport, useImports, useUndoImport } from "./queries";
import { skippedRows } from "./rows";
import "../../shared/ui/tracker.css";

export default function ImportExport() {
  const [pageIndex, setPageIndex] = useState(0);
  const { page, loading, failure } = useImports(pageIndex);
  const undoImport = useUndoImport();
  const reportRequest = useImportReport();
  const report = reportRequest.data;
  const [error, setError] = useAlert(failure, reportRequest.error);
  const [undoMessage, setUndoMessage] = useState("");
  const downloadExport = async (format: string) => {
    try {
      saveBlob(
        await exportService.applications(format),
        `applications.${format.toLowerCase()}`,
      );
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const downloadBackup = async () => {
    try {
      saveBlob(await exportService.backup(), "careercrack-backup.json");
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const undo = async (job: ImportJob) => {
    try {
      const response = await undoImport.mutateAsync(job.id);
      setUndoMessage(
        `Undo complete. ${response?.deletedApplications ?? job.importedRows ?? 0} applications deleted.`,
      );
    } catch (e) {
      setError(errorMessage(e));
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
        <ImportPanel onError={setError} />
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
        <ImportHistory
          jobs={page?.content || []}
          loading={loading}
          onViewReport={(job) => reportRequest.mutate(job.id)}
          onUndo={undo}
        />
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
          onClose={() => reportRequest.reset()}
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
