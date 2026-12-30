import { Link } from "react-router-dom";
import { formatInstant } from "../../shared/formatters";
import { EmptyState } from "../../shared/ui/Shared";
import type { CalendarEvent } from "../calendar/api";

export function EventList({
  title,
  events = [],
  overdue = false,
  onComplete,
}: {
  title: string;
  events?: CalendarEvent[];
  overdue?: boolean;
  onComplete: (event: CalendarEvent, completed: boolean) => void;
}) {
  return (
    <section className={`db-list ${overdue ? "overdue" : ""}`}>
      <h2>{title}</h2>
      {!events.length ? (
        <EmptyState title={overdue ? "Nothing overdue" : "Nothing scheduled"} />
      ) : (
        events.map((event) => (
          <div className="db-event" key={event.id}>
            <label>
              <input
                type="checkbox"
                checked={event.completed}
                onChange={(e) => onComplete(event, e.target.checked)}
              />
            </label>
            <div>
              <Link to={`/applications/${event.applicationId}`}>
                <strong>{event.title}</strong>
              </Link>
              <small>
                {event.companyName} · {event.roleTitle}
              </small>
              <small>{formatInstant(event.eventAt)}</small>
            </div>
          </div>
        ))
      )}
    </section>
  );
}
