import { Link } from "react-router-dom";
import { EVENT_TYPES } from "../../../shared/constants";
import type { CalendarEvent } from "../../calendar/api";
import { comingUp, formatEventTime } from "../homeUtils";
import type { SourceStatus } from "../useHomeData";

const eventName = (type: string) =>
  EVENT_TYPES.find((item) => item.value === type)?.label || "Other";

export const ComingUp = ({
  upcoming = [],
  overdue = [],
  status,
  onRetry,
  onDone,
}: {
  upcoming?: CalendarEvent[];
  overdue?: CalendarEvent[];
  status?: SourceStatus;
  onRetry: () => void;
  onDone: (event: CalendarEvent) => void;
}) => (
  <section
    className="hm-card hm-coming-up"
    aria-busy={status?.state === "loading"}
  >
    <div className="hm-card-heading">
      <h2>Coming up</h2>
      <Link to="/calendar">Open calendar</Link>
    </div>
    {status?.state === "loading" ? (
      <p className="hm-muted">Loading events…</p>
    ) : status?.state === "error" ? (
      <div className="hm-section-error" role="alert">
        <span>{status.message}</span>
        <button type="button" className="hm-text-button" onClick={onRetry}>
          Try again
        </button>
      </div>
    ) : comingUp(upcoming, overdue).length === 0 ? (
      <p className="hm-empty">
        Nothing scheduled. Add a follow-up from an{" "}
        <Link to="/applications">application</Link>.
      </p>
    ) : (
      <ul className="hm-event-list">
        {comingUp(upcoming, overdue).map((event) => (
          <li className="hm-event-row" key={event.id}>
            <label className="hm-done-control">
              <input
                type="checkbox"
                checked={Boolean(event.completed)}
                onChange={(change) => {
                  if (change.target.checked) onDone(event);
                }}
                aria-label={`Mark ${event.title || "event"} done`}
              />
              <span>Done</span>
            </label>
            <div className="hm-event-copy">
              <div className="hm-event-topline">
                {event.overdue ? (
                  <span className="hm-overdue-label">Overdue</span>
                ) : null}
                <span className="hm-event-chip">
                  {eventName(event.eventType)}
                </span>
                <strong>{event.title}</strong>
              </div>
              <div className="hm-event-meta">
                {event.applicationId ? (
                  <Link to={`/applications/${event.applicationId}`}>
                    {[event.companyName, event.roleTitle]
                      .filter(Boolean)
                      .join(", ") || "View application"}
                  </Link>
                ) : (
                  <span>
                    {[event.companyName, event.roleTitle]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                )}
                <time dateTime={event.eventAt}>
                  {formatEventTime(event.eventAt)}
                </time>
              </div>
            </div>
          </li>
        ))}
      </ul>
    )}
  </section>
);
