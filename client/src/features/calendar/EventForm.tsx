import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ApiError, type FieldErrors } from "../../api/client";
import { EVENT_TYPES } from "../../shared/constants";
import { errorMessage } from "../../shared/errorText";
import {
  dateTimeValueToInstant,
  localDateTimeValue,
  toApiBody,
} from "../../shared/formatters";
import { FieldError } from "../../shared/ui/Shared";
import type { CalendarEvent, EventBody } from "./api";

const presets = [
  ["NONE", "No reminder"],
  ["AT", "At the time of the event"],
  ["15", "15 minutes before"],
  ["60", "1 hour before"],
  ["1440", "1 day before"],
  ["CUSTOM", "Custom"],
];

export default function EventForm({
  initial,
  onSave,
  onClose,
}: {
  // the event being edited, if it is not a new one
  initial?: CalendarEvent;
  onSave: (body: EventBody) => Promise<unknown>;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    eventType: initial?.eventType ?? "OTHER",
    title: initial?.title ?? "",
    location: initial?.location ?? "",
    completed: initial?.completed ?? false,
    notes: initial?.notes ?? "",
    eventAt: localDateTimeValue(initial?.eventAt),
    remindAt: localDateTimeValue(initial?.remindAt),
  });
  const [reminder, setReminder] = useState(
    initial?.remindAt ? "CUSTOM" : "NONE",
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const set =
    (key: keyof typeof form) =>
    (
      event: ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setForm((f) => ({ ...f, [key]: event.target.value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const eventAt = dateTimeValueToInstant(form.eventAt);
    let remindAt: string | null = null;
    if (reminder === "AT") remindAt = eventAt;
    else if (["15", "60", "1440"].includes(reminder))
      remindAt = new Date(
        new Date(eventAt as string).getTime() - Number(reminder) * 60000,
      ).toISOString();
    else if (reminder === "CUSTOM")
      remindAt = dateTimeValueToInstant(form.remindAt);
    const body = toApiBody({
      eventType: form.eventType,
      title: form.title,
      eventAt,
      location: form.location,
      remindAt,
      completed: Boolean(form.completed),
      notes: form.notes,
    });
    try {
      await onSave(body);
      onClose();
    } catch (error) {
      const fieldErrors = error instanceof ApiError ? error.fieldErrors : null;
      setErrors(fieldErrors || {});
      if (!fieldErrors) window.alert(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="tr-form" onSubmit={submit}>
      <label>
        Event type
        <select
          className="cc-select"
          value={form.eventType}
          onChange={set("eventType")}
        >
          {EVENT_TYPES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <FieldError errors={errors} name="eventType" />
      </label>
      <label>
        Title
        <input
          className="cc-input"
          required
          maxLength={255}
          value={form.title}
          onChange={set("title")}
        />
        <FieldError errors={errors} name="title" />
      </label>
      <label>
        Date and time
        <input
          className="cc-input"
          required
          type="datetime-local"
          value={form.eventAt}
          onChange={set("eventAt")}
        />
        <FieldError errors={errors} name="eventAt" />
      </label>
      <label>
        Reminder
        <select
          className="cc-select"
          value={reminder}
          onChange={(e) => setReminder(e.target.value)}
        >
          {presets.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <small>Reminders are sent by the server.</small>
      </label>
      {reminder === "CUSTOM" && (
        <label>
          Remind at
          <input
            className="cc-input"
            type="datetime-local"
            value={form.remindAt}
            onChange={set("remindAt")}
          />
          <FieldError errors={errors} name="remindAt" />
        </label>
      )}
      <label className="tr-span">
        Location or meeting link
        <input
          className="cc-input"
          value={form.location || ""}
          onChange={set("location")}
        />
        <FieldError errors={errors} name="location" />
      </label>
      <label className="tr-span">
        Notes
        <textarea
          className="cc-textarea"
          value={form.notes || ""}
          onChange={set("notes")}
        />
        <FieldError errors={errors} name="notes" />
      </label>
      <div className="tr-actions tr-span">
        <button className="cc-button" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="cc-button primary" disabled={saving}>
          {saving ? "Saving…" : "Save event"}
        </button>
      </div>
    </form>
  );
}
