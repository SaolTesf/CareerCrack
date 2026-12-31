import { useState } from "react";
import { Link } from "react-router-dom";
import { exportService } from "../transfer/api";
import { errorText } from "../../shared/errorText";
import { saveBlob } from "../../shared/ui/Shared";

export const DataSection = ({
  downloadBackup,
  backupLoading,
}: {
  downloadBackup: () => void;
  backupLoading: boolean;
}) => {
  const [downloading, setDownloading] = useState("");
  const [error, setError] = useState("");

  const downloadApplications = async (format: "csv" | "xlsx") => {
    setDownloading(format);
    setError("");
    try {
      const extension = format === "csv" ? "csv" : "xlsx";
      saveBlob(
        await exportService.applications(format),
        `applications.${extension}`,
      );
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setDownloading("");
    }
  };

  return (
    <section className="st-card" id="your-data" aria-labelledby="st-data-title">
      <h2 id="st-data-title">Your data</h2>
      <p>Download a copy of your applications, or a full backup.</p>
      <div className="st-data-actions">
        <button
          type="button"
          className="st-button"
          disabled={Boolean(downloading)}
          onClick={() => downloadApplications("csv")}
        >
          {downloading === "csv" ? "Downloading…" : "Applications (CSV)"}
        </button>
        <button
          type="button"
          className="st-button"
          disabled={Boolean(downloading)}
          onClick={() => downloadApplications("xlsx")}
        >
          {downloading === "xlsx" ? "Downloading…" : "Applications (Excel)"}
        </button>
        <button
          type="button"
          className="st-button"
          disabled={backupLoading}
          onClick={downloadBackup}
        >
          {backupLoading ? "Downloading…" : "Full backup (JSON)"}
        </button>
      </div>
      {error ? (
        <p className="st-inline-error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="st-note">
        The backup contains your companies, contacts, applications, events and
        notes, and the details of your documents, but not the document files
        themselves.
      </p>
      <Link to="/import-export">Import data or undo an import</Link>
    </section>
  );
};
