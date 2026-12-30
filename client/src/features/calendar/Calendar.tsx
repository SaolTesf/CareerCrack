import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { EVENT_TYPES } from "../../shared/constants";
import { errorMessage } from "../../shared/errorText";
import { formatInstant } from "../../shared/formatters";
import { isWebLink } from "../../shared/links";
import {
  ConfirmButton,
  EmptyState,
  Modal,
  Spinner,
  StatusBadge,
} from "../../shared/ui/Shared";
import { useAlert } from "../../shared/useAlert";
import type { CalendarEvent, EventBody } from "./api";
import { dayKey, monthOf, weeksOf } from "./days";
import EventForm from "./EventForm";
import {
  useCalendarEvents,
  useCompleteEvent,
  useDeleteEvent,
  useSaveEvent,
} from "./queries";
import "../../shared/ui/tracker.css";

export default function Calendar() {
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const { days, from, to } = useMemo(() => weeksOf(month), [month]);
  const [showCompleted, setShowCompleted] = useState(true);
  const { events, loading, failure } = useCalendarEvents({
    from,
    to,
    includeCompleted: showCompleted,
  });
  const [error, setError] = useAlert(failure);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = events.find((event) => event.id === selectedId);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const completeEvent = useCompleteEvent();
  const saveEvent = useSaveEvent();
  const deleteEvent = useDeleteEvent();
  const grouped = events.reduce<Record<string, CalendarEvent[]>>(
    (groups, event) => {
      const key = dayKey(new Date(event.eventAt));
      groups[key] ||= [];
      groups[key].push(event);
      return groups;
    },
    {},
  );
  const monthLabel = month.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const done = async (event: CalendarEvent, completed: boolean) => {
    try {
      await completeEvent(event, completed);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const update = async (body: EventBody, event: CalendarEvent) => {
    await saveEvent.mutateAsync({
      applicationId: event.applicationId,
      id: event.id,
      body,
    });
    setEditing(null);
    setSelectedId(null);
  };
  const remove = async (event: CalendarEvent) => {
    try {
      await deleteEvent.mutateAsync(event);
      setSelectedId(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const renderEvent = (event: CalendarEvent, compact = false) => {
    const type = EVENT_TYPES.find((item) => item.value === event.eventType);
    const date = new Date(event.eventAt);
    const overdue = !event.completed && date < new Date();
    return (
      <button
        type="button"
        key={event.id}
        className={`ev-chip ${overdue ? "overdue" : ""} ${compact ? "agenda" : ""}`}
        style={{ "--event-color": type?.color || "#8b98a5" } as CSSProperties}
        onClick={() => setSelectedId(event.id)}
      >
        <time>
          {date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
        </time>{" "}
        {event.title}
        {compact && <small>{event.companyName}</small>}
      </button>
    );
  };

  return (
    <main className="ev-page tr-page">
      <header className="tr-header">
        <div>
          <h1>Calendar</h1>
          <p>Interviews, follow-ups and important deadlines.</p>
        </div>
        <label className="ap-toggle">
          <input
            type="checkbox"
            checked={showCompleted}
            onChange={(e) => setShowCompleted(e.target.checked)}
          />
          Show completed
        </label>
      </header>
      {error && (
        <div className="tr-alert">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
      <div className="ev-controls">
        <div>
          <button
            className="cc-button"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          >
            ‹
          </button>
          <button
            className="cc-button"
            onClick={() => setMonth(monthOf(new Date()))}
          >
            Today
          </button>
          <button
            className="cc-button"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
            }
          >
            ›
          </button>
        </div>
        <h2>{monthLabel}</h2>
        <span>{loading ? "Updating…" : `${events.length} events`}</span>
      </div>
      {loading && !events.length ? (
        <Spinner label="Loading calendar…" />
      ) : (
        <>
          <div className="ev-grid">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div className="ev-weekday" key={day}>
                {day}
              </div>
            ))}
            {days.map((date) => {
              const key = dayKey(date);
              const activeMonth = date.getMonth() === month.getMonth();
              return (
                <div
                  key={key}
                  className={`ev-day ${activeMonth ? "" : "outside"} ${key === dayKey(new Date()) ? "today" : ""}`}
                >
                  <div className="ev-day-number">{date.getDate()}</div>
                  {(grouped[key] || [])
                    .slice(0, 4)
                    .map((event) => renderEvent(event))}
                  {(grouped[key]?.length || 0) > 4 && (
                    <small className="ev-more">
                      +{grouped[key].length - 4} more
                    </small>
                  )}
                </div>
              );
            })}
          </div>
          <section className="ev-agenda">
            <h2>Agenda</h2>
            {events.map((event) => (
              <div key={event.id} className="ev-agenda-row">
                {renderEvent(event, true)}
                <Link to={`/applications/${event.applicationId}`}>
                  {event.companyName} — {event.roleTitle}
                </Link>
                <span>{formatInstant(event.eventAt)}</span>
              </div>
            ))}
            {!events.length && <EmptyState title="No events in this month" />}
          </section>
        </>
      )}
      {selected && (
        <Modal title={selected.title} onClose={() => setSelectedId(null)}>
          <div className="ev-popover">
            <StatusBadge status={selected.eventType} items={EVENT_TYPES} />
            <p>
              <Link to={`/applications/${selected.applicationId}`}>
                {selected.companyName} — {selected.roleTitle}
              </Link>
            </p>
            <p>{formatInstant(selected.eventAt)}</p>
            {selected.location && (
              <p>
                {isWebLink(selected.location) ? (
                  <a
                    href={selected.location}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {selected.location}
                  </a>
                ) : (
                  selected.location
                )}
              </p>
            )}
            {selected.notes && <p className="tr-pre">{selected.notes}</p>}
            <label className="ap-toggle">
              <input
                type="checkbox"
                checked={selected.completed}
                onChange={(e) => done(selected, e.target.checked)}
              />
              Done
            </label>
            <div className="tr-actions">
              <button
                className="cc-button"
                onClick={() => setEditing(selected)}
              >
                Edit
              </button>
              <ConfirmButton onConfirm={() => remove(selected)} />
            </div>
          </div>
        </Modal>
      )}
      {editing && (
        <Modal title="Edit event" onClose={() => setEditing(null)}>
          <EventForm
            initial={editing}
            onSave={(body) => update(body, editing)}
            onClose={() => setEditing(null)}
          />
        </Modal>
      )}
    </main>
  );
}
