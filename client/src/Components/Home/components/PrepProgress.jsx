import React from "react";
import { Link } from "react-router-dom";
import { computeProblemStats } from "../../../utils/problemStats";

const STATUS_LABELS = [
  ["TODO", "To do"],
  ["ATTEMPTED", "Attempted"],
  ["REVIEW", "Review"],
  ["SOLVED", "Solved"],
  ["MASTERED", "Mastered"],
];

export const PrepProgress = ({ problems = [], status, onRetry }) => {
  const stats = computeProblemStats(problems);
  const percentage = stats.total
    ? Math.round((stats.done / stats.total) * 100)
    : 0;
  return (
    <section
      className="hm-card hm-prep-card"
      aria-busy={status?.state === "loading"}
    >
      <div className="hm-card-heading">
        <div>
          <h2>Interview prep progress</h2>
          <p className="hm-muted">
            {stats.thisWeek} updated in the last 7 days
          </p>
        </div>
        <Link to="/problems">Go to problems</Link>
      </div>
      {status?.state === "loading" ? (
        <p className="hm-muted">Loading problem progress…</p>
      ) : status?.state === "error" ? (
        <div className="hm-section-error" role="alert">
          <span>{status.message}</span>
          <button type="button" className="hm-text-button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="hm-prep-summary">
            <strong>{percentage}%</strong>
            <span>
              {stats.done} of {stats.total} problems solved or mastered
            </span>
          </div>
          <div
            className="hm-segments"
            role="img"
            aria-label="Problems by status"
          >
            {STATUS_LABELS.map(([key]) =>
              stats.byStatus[key] ? (
                <span
                  key={key}
                  className={`hm-segment hm-${key.toLowerCase()}`}
                  style={{ flexGrow: stats.byStatus[key] }}
                  title={`${key}: ${stats.byStatus[key]}`}
                />
              ) : null,
            )}
          </div>
          <ul className="hm-prep-legend">
            {STATUS_LABELS.map(([key, label]) => (
              <li key={key}>
                <span className={`hm-status-dot hm-${key.toLowerCase()}`} />
                {label} <strong>{stats.byStatus[key] || 0}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};
