import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { eventService } from "../../services/eventService";
import { EVENT_TYPES } from "../../constants/tracker";
import { formatInstant } from "../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  Modal,
  Spinner,
  StatusBadge,
} from "../Shared/Shared";
import EventForm from "./EventForm";
import "./tracker.css";

const dayKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const startOfDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());
const errorText = (e) =>
  e?.message || "Something went wrong. Please try again.";

export default function Calendar() {
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [events, setEvents] = useState([]);
  const [showCompleted, setShowCompleted] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [editModal, setEditModal] = useState(null);
  const [error, setError] = useState("");
  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const end = new Date(last);
    end.setDate(last.getDate() + (6 - last.getDay()));
    return {
      start,
      end,
      values: Array.from(
        { length: Math.round((end - start) / 86400000) + 1 },
        (_, i) =>
          new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
      ),
    };
  }, [month]);
  const load = useCallback(() => {
    setLoading(true);
    const from = startOfDay(days.start).toISOString();
    const to = new Date(
      days.end.getFullYear(),
      days.end.getMonth(),
      days.end.getDate(),
      23,
      59,
      59,
      999,
    ).toISOString();
    eventService
      .calendar({ from, to, includeCompleted: showCompleted })
      .then((rows) => setEvents(rows || []))
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [days, showCompleted]);
  useEffect(() => {
    load();
  }, [load]);
  const grouped = useMemo(
    () =>
      events.reduce((acc, event) => {
        const key = dayKey(new Date(event.eventAt));
        acc[key] ||= [];
        acc[key].push(event);
        return acc;
      }, {}),
    [events],
  );
  const monthLabel = month.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const done = async (event, completed) => {
    setEvents((list) =>
      list.map((item) =>
        item.id === event.id ? { ...item, completed } : item,
      ),
    );
    try {
      const saved = await eventService.setCompleted(event.id, completed);
      setEvents((list) =>
        list.map((item) => (item.id === event.id ? saved : item)),
      );
    } catch (e) {
      setEvents((list) =>
        list.map((item) => (item.id === event.id ? event : item)),
      );
      setSelected((current) => (current?.id === event.id ? event : current));
      setError(errorText(e));
    }
  };
  const saveEvent = async (body, event) => {
    await eventService.update(event.applicationId, event.id, body);
    setEditModal(null);
    setSelected(null);
    load();
  };
  const removeEvent = async (event) => {
    try {
      await eventService.remove(event.applicationId, event.id);
      setSelected(null);
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };
  const renderEvent = (event, compact = false) => {
    const type = EVENT_TYPES.find((item) => item.value === event.eventType);
    const date = new Date(event.eventAt);
    const overdue = !event.completed && date < new Date();
    return (
      <button
        type="button"
        key={event.id}
        className={`ev-chip ${overdue ? "overdue" : ""} ${compact ? "agenda" : ""}`}
        style={{ "--event-color": type?.color || "#8b98a5" }}
        onClick={() => setSelected(event)}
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
          <button className="cc-button" onClick={() => setMonth(new Date())}>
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
            {days.values.map((date) => {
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
        <Modal title={selected.title} onClose={() => setSelected(null)}>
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
                {/^https?:\/\//i.test(selected.location) ? (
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
                onChange={async (e) => {
                  const next = { ...selected, completed: e.target.checked };
                  setSelected(next);
                  await done(selected, e.target.checked);
                }}
              />
              Done
            </label>
            <div className="tr-actions">
              <button
                className="cc-button"
                onClick={() => setEditModal(selected)}
              >
                Edit
              </button>
              <ConfirmButton onConfirm={() => removeEvent(selected)} />
            </div>
          </div>
        </Modal>
      )}
      {editModal && (
        <Modal title="Edit event" onClose={() => setEditModal(null)}>
          <EventForm
            initial={editModal}
            onSave={(body) => saveEvent(body, editModal)}
            onClose={() => setEditModal(null)}
          />
        </Modal>
      )}
    </main>
  );
}
