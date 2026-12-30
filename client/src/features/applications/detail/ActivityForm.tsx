import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ApiError, type FieldErrors } from "../../../api/client";
import { ACTIVITY_TYPES } from "../../../shared/constants";
import { errorMessage } from "../../../shared/errorText";
import {
  dateTimeValueToInstant,
  localDateTimeValue,
  toApiBody,
} from "../../../shared/formatters";
import { FieldError } from "../../../shared/ui/Shared";
import type { CalendarEvent } from "../../calendar/api";
import type { Activity, ActivityBody } from "../api";

export const ActivityForm = ({
  initial,
  events,
  onSave,
  onClose,
}: {
  // the note being edited, if it is not a new one
  initial?: Activity;
  // the events it can be about
  events: CalendarEvent[];
  onSave: (body: ActivityBody) => Promise<unknown>;
  onClose: () => void;
}) => {
  const [form, setForm] = useState(() => ({
    activityType: initial?.activityType ?? "NOTE",
    title: initial?.title ?? "",
    questionsAsked: initial?.questionsAsked ?? "",
    notes: initial?.notes ?? "",
    selfRating: String(initial?.selfRating ?? ""),
    occurredAt: localDateTimeValue(
      initial?.occurredAt || new Date().toISOString(),
    ),
    eventId: String(initial?.eventId || ""),
  }));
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
    try {
      await onSave(
        toApiBody({
          activityType: form.activityType,
          title: form.title,
          occurredAt: dateTimeValueToInstant(form.occurredAt),
          eventId: form.eventId ? Number(form.eventId) : null,
          questionsAsked: form.questionsAsked,
          notes: form.notes,
          selfRating: form.selfRating ? Number(form.selfRating) : null,
        }),
      );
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
        Type
        <select
          className="cc-select"
          value={form.activityType || "NOTE"}
          onChange={set("activityType")}
        >
          {ACTIVITY_TYPES.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Title
        <input
          className="cc-input"
          required
          value={form.title}
          onChange={set("title")}
        />
        <FieldError errors={errors} name="title" />
      </label>
      <label>
        Date and time
        <input
          className="cc-input"
          type="datetime-local"
          value={form.occurredAt || ""}
          onChange={set("occurredAt")}
        />
        <FieldError errors={errors} name="occurredAt" />
      </label>
      <label>
        Scheduled event
        <select
          className="cc-select"
          value={form.eventId || ""}
          onChange={set("eventId")}
        >
          <option value="">Not linked</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}
            </option>
          ))}
        </select>
        <FieldError errors={errors} name="eventId" />
      </label>
      <label className="tr-span">
        Questions asked
        <textarea
          className="cc-textarea"
          value={form.questionsAsked || ""}
          onChange={set("questionsAsked")}
        />
        <FieldError errors={errors} name="questionsAsked" />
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
      <label>
        Self-rating
        <select
          className="cc-select"
          value={form.selfRating || ""}
          onChange={set("selfRating")}
        >
          <option value="">Not rated</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {"★".repeat(n)} ({n})
            </option>
          ))}
        </select>
        <FieldError errors={errors} name="selfRating" />
      </label>
      <div className="tr-actions tr-span">
        <button type="button" className="cc-button" onClick={onClose}>
          Cancel
        </button>
        <button className="cc-button primary" disabled={saving}>
          {saving ? "Saving…" : "Save note"}
        </button>
      </div>
    </form>
  );
};
