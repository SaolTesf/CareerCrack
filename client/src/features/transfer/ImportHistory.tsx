import { IMPORT_STATUSES } from "../../shared/constants";
import { formatInstant } from "../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  Spinner,
  StatusBadge,
} from "../../shared/ui/Shared";
import type { ImportJob } from "./api";
import { skippedRows } from "./rows";

// the table of earlier imports
export function ImportHistory({
  jobs,
  loading,
  onViewReport,
  onUndo,
}: {
  jobs: ImportJob[];
  loading: boolean;
  onViewReport: (job: ImportJob) => void;
  onUndo: (job: ImportJob) => void;
}) {
  return loading ? (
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
          {jobs.map((job) => (
            <tr key={job.id}>
              <td>{job.fileName}</td>
              <td>{formatInstant(job.createdAt)}</td>
              <td>
                <StatusBadge status={job.status} items={IMPORT_STATUSES} />
              </td>
              <td>{job.importedRows || 0}</td>
              <td>{skippedRows(job)}</td>
              <td>{job.failedRows || 0}</td>
              <td className="tr-row-actions">
                <button className="cc-button" onClick={() => onViewReport(job)}>
                  View report
                </button>
                <ConfirmButton
                  onConfirm={() => onUndo(job)}
                  message={`This deletes all ${job.importedRows || 0} applications created by this import, including any you edited or moved since. Companies it created are kept.`}
                />
              </td>
            </tr>
          ))}
          {!jobs.length && (
            <tr>
              <td colSpan={7}>
                <EmptyState title="No imports yet" />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
