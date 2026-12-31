import type { DragEvent } from "react";
import { APPLICATION_STATUSES } from "../../shared/constants";
import { formatDate, formatSalaryRange } from "../../shared/formatters";
import { StatusBadge } from "../../shared/ui/Shared";
import type { ApplicationSummary, BoardColumn } from "./api";

export const Board = ({
  columns,
  onMove,
  onQuickAdd,
  onOpen,
}: {
  columns: BoardColumn[];
  onMove: (card: ApplicationSummary, status: string, index?: number) => void;
  onQuickAdd: (status: string) => void;
  onOpen: (id: number) => void;
}) => {
  // the card being dragged, which carries only its id
  const carried = (event: DragEvent) => {
    const id = event.dataTransfer.getData("text/plain");
    return columns
      .flatMap((column) => column.applications || [])
      .find((card) => String(card.id) === id);
  };
  return (
    <section className="ap-board">
      {columns.map((column) => {
        const status = APPLICATION_STATUSES.find(
          (item) => item.value === column.status,
        );
        return (
          <div
            key={column.status}
            className="ap-column"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const card = carried(e);
              if (card) onMove(card, column.status);
            }}
          >
            <div className="ap-column-head">
              <h2>
                <i style={{ background: status?.color }} />
                {status?.label || column.status}
                <span>{column.count ?? column.applications?.length ?? 0}</span>
              </h2>
              <button
                aria-label={`Add ${status?.label} application`}
                onClick={() => onQuickAdd(column.status)}
              >
                +
              </button>
            </div>
            <div className="ap-column-list">
              {(column.applications || []).map((app, index) => (
                <article
                  key={app.id}
                  className="ap-card"
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", String(app.id))
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const card = carried(e);
                    if (card) onMove(card, column.status, index);
                  }}
                  onClick={() => onOpen(app.id)}
                >
                  <div className="ap-card-title">
                    <strong>{app.roleTitle}</strong>
                    <select
                      aria-label={`Move ${app.roleTitle}`}
                      value={app.status}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        e.stopPropagation();
                        onMove(app, e.target.value);
                      }}
                    >
                      <option value={app.status}>Move to…</option>
                      {APPLICATION_STATUSES.filter(
                        (s) => s.value !== app.status,
                      ).map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <span className="ap-card-company">{app.companyName}</span>
                  {app.salaryMin != null || app.salaryMax != null ? (
                    <span>
                      {formatSalaryRange(
                        app.salaryMin,
                        app.salaryMax,
                        app.salaryCurrency,
                        app.salaryPeriod,
                      )}
                    </span>
                  ) : null}
                  <span>
                    {[app.location, app.workMode?.toLowerCase()]
                      .filter(Boolean)
                      .join(" · ") || "Location not set"}
                  </span>
                  {app.appliedDate && (
                    <span>Applied {formatDate(app.appliedDate)}</span>
                  )}
                  {app.source && <small>via {app.source}</small>}
                  <div className="ap-card-footer">
                    <StatusBadge
                      status={app.status}
                      items={APPLICATION_STATUSES}
                    />
                    <small>#{index + 1}</small>
                  </div>
                </article>
              ))}
              {!column.applications?.length && (
                <button
                  className="ap-column-empty"
                  onClick={() => onQuickAdd(column.status)}
                >
                  Add the first one
                </button>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
};
