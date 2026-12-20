import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { activityService } from "../../services/activityService";
import { applicationService } from "../../services/applicationService";
import { companyService } from "../../services/companyService";
import { contactService } from "../../services/contactService";
import { documentService } from "../../services/documentService";
import { eventService } from "../../services/eventService";
import {
  ACTIVITY_TYPES,
  APPLICATION_STATUSES,
  DOCUMENT_TYPES,
  EVENT_TYPES,
} from "../../constants/tracker";
import {
  dateTimeValueToInstant,
  formatDate,
  formatInstant,
  formatSalaryRange,
  localDateTimeValue,
  timeAgo,
  toApiBody,
} from "../../shared/formatters";
import { ApplicationForm } from "./Applications";
import EventForm from "./EventForm";
import {
  ConfirmButton,
  EmptyState,
  FieldError,
  Modal,
  Pagination,
  Spinner,
  StatusBadge,
  saveBlob,
} from "../Shared/Shared";
import "./tracker.css";

const messageOf = (error) =>
  error?.message || "Something went wrong. Please try again.";
const validUrl = (value) => /^https?:\/\//i.test(value || "");
const tabs = [
  "Overview",
  "Timeline",
  "Events",
  "Notes",
  "Documents",
  "Contacts",
];

function ActivityForm({ initial, events, onSave, onClose }) {
  const [form, setForm] = useState({
    activityType: "NOTE",
    title: "",
    questionsAsked: "",
    notes: "",
    selfRating: "",
    ...initial,
    occurredAt: localDateTimeValue(
      initial?.occurredAt || new Date().toISOString(),
    ),
    eventId: initial?.eventId || "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (event) =>
    setForm((f) => ({ ...f, [key]: event.target.value }));
  const submit = async (event) => {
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
      setErrors(error.fieldErrors || {});
      if (!error.fieldErrors) window.alert(messageOf(error));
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
}

function EventsTab({ application, onError }) {
  const [events, setEvents] = useState([]);
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(
    () =>
      eventService
        .listForApplication(application.id)
        .then((data) =>
          setEvents(
            [...(data || [])].sort(
              (a, b) => new Date(a.eventAt) - new Date(b.eventAt),
            ),
          ),
        )
        .catch((e) => onError(messageOf(e)))
        .finally(() => setLoading(false)),
    [application.id, onError],
  );
  useEffect(() => {
    load();
  }, [load]);
  const save = async (body, id) => {
    await (id
      ? eventService.update(application.id, id, body)
      : eventService.create(application.id, body));
    load();
  };
  return (
    <section className="ap-subsection">
      <div className="tr-section-head">
        <h2>Events</h2>
        <button className="cc-button primary" onClick={() => setModal({})}>
          Add event
        </button>
      </div>
      {loading ? (
        <Spinner />
      ) : (
        events.map((event) => {
          const overdue =
            !event.completed && new Date(event.eventAt) < new Date();
          return (
            <article
              className={`ap-event-row ${overdue ? "overdue" : ""}`}
              key={event.id}
            >
              <div className="ap-event-time">
                <strong>{formatInstant(event.eventAt)}</strong>
                <StatusBadge status={event.eventType} items={EVENT_TYPES} />
              </div>
              <div className="ap-event-content">
                <strong>{event.title}</strong>
                <small>
                  {event.location || "No location"}
                  {event.remindAt
                    ? ` · reminder ${formatInstant(event.remindAt)}`
                    : ""}
                </small>
                {event.notes && <p className="tr-pre">{event.notes}</p>}
              </div>
              <label className="ap-done">
                <input
                  type="checkbox"
                  checked={event.completed}
                  onChange={async () => {
                    setEvents((list) =>
                      list.map((item) =>
                        item.id === event.id
                          ? { ...item, completed: !item.completed }
                          : item,
                      ),
                    );
                    try {
                      const saved = await eventService.setCompleted(
                        event.id,
                        !event.completed,
                      );
                      setEvents((list) =>
                        list.map((item) =>
                          item.id === event.id ? saved : item,
                        ),
                      );
                    } catch (e) {
                      setEvents((list) =>
                        list.map((item) =>
                          item.id === event.id ? event : item,
                        ),
                      );
                      onError(messageOf(e));
                    }
                  }}
                />
                Done
              </label>
              <button className="cc-button" onClick={() => setModal({ event })}>
                Edit
              </button>
              <ConfirmButton
                onConfirm={async () => {
                  try {
                    await eventService.remove(application.id, event.id);
                    load();
                  } catch (e) {
                    onError(messageOf(e));
                  }
                }}
              />
            </article>
          );
        })
      )}
      {!loading && !events.length && <EmptyState title="No events planned" />}
      {modal && (
        <Modal
          title={modal.event ? "Edit event" : "Add event"}
          onClose={() => setModal(null)}
        >
          <EventForm
            initial={modal.event}
            onSave={(body) => save(body, modal.event?.id)}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </section>
  );
}

function NotesTab({ application, onError }) {
  const [page, setPage] = useState(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [events, setEvents] = useState([]);
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => {
    setLoading(true);
    activityService
      .list(application.id, {
        page: pageIndex,
        size: 10,
        sortBy: "occurredAt",
        ascending: false,
      })
      .then(setPage)
      .catch((e) => onError(messageOf(e)))
      .finally(() => setLoading(false));
  }, [application.id, pageIndex, onError]);
  useEffect(() => {
    load();
    eventService
      .listForApplication(application.id)
      .then((rows) => setEvents(rows || []))
      .catch(() => setEvents([]));
  }, [load, application.id]);
  const save = async (body, id) => {
    await (id
      ? activityService.update(application.id, id, body)
      : activityService.create(application.id, body));
    load();
  };
  return (
    <section className="ap-subsection">
      <div className="tr-section-head">
        <h2>Notes and interview log</h2>
        <button className="cc-button primary" onClick={() => setModal({})}>
          Add note
        </button>
      </div>
      {loading ? (
        <Spinner />
      ) : (
        (page?.content || []).map((note) => (
          <article className="ap-note" key={note.id}>
            <header>
              <span className="ap-note-type">
                {ACTIVITY_TYPES.find((x) => x.value === note.activityType)
                  ?.label || "Note"}
              </span>
              <strong>{note.title}</strong>
              <time>{formatInstant(note.occurredAt)}</time>
              {note.selfRating && (
                <span
                  className="ap-stars"
                  aria-label={`${note.selfRating} out of 5`}
                >
                  {"★".repeat(note.selfRating)}
                  {"☆".repeat(5 - note.selfRating)}
                </span>
              )}
            </header>
            {note.eventTitle && <small>Event: {note.eventTitle}</small>}
            {note.questionsAsked && (
              <details>
                <summary>Questions asked</summary>
                <p className="tr-pre">{note.questionsAsked}</p>
              </details>
            )}
            {note.notes && (
              <details>
                <summary>Notes</summary>
                <p className="tr-pre">{note.notes}</p>
              </details>
            )}
            <footer>
              <button className="cc-button" onClick={() => setModal({ note })}>
                Edit
              </button>
              <ConfirmButton
                onConfirm={async () => {
                  try {
                    await activityService.remove(application.id, note.id);
                    load();
                  } catch (e) {
                    onError(messageOf(e));
                  }
                }}
              />
            </footer>
          </article>
        ))
      )}
      {!loading && !page?.content?.length && (
        <EmptyState title="No notes yet">
          Log interview feedback or questions here.
        </EmptyState>
      )}
      <Pagination
        page={page}
        onPageChange={setPageIndex}
        onSizeChange={() => {}}
        sizes={[10]}
      />
      {modal && (
        <Modal
          title={modal.note ? "Edit note" : "Add note"}
          onClose={() => setModal(null)}
          wide
        >
          <ActivityForm
            initial={modal.note}
            events={events}
            onSave={(body) => save(body, modal.note?.id)}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </section>
  );
}

function DocumentsTab({ application, onError, onRefresh }) {
  const [documents, setDocuments] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const attached = application.documents || [];
  useEffect(() => {
    documentService
      .list()
      .then(setDocuments)
      .catch((e) => onError(messageOf(e)));
  }, [onError]);
  const attach = async (ids) => {
    if (ids.length > 20) {
      onError("An application can have at most 20 documents attached.");
      return;
    }
    setSaving(true);
    try {
      await applicationService.setDocuments(application.id, ids);
      await onRefresh();
    } catch (e) {
      onError(messageOf(e));
    } finally {
      setSaving(false);
    }
  };
  const byType = (type) => documents.filter((doc) => doc.docType === type);
  const selectedIds = attached.map((doc) => doc.id);
  const typeLabel = (type) =>
    DOCUMENT_TYPES.find((x) => x.value === type)?.label || type;
  return (
    <section className="ap-subsection">
      <div className="tr-section-head">
        <h2>Attached documents</h2>
        <button className="cc-button" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Hide attach options" : "Attach documents"}
        </button>
      </div>
      {attached.map((doc) => (
        <div className="ap-document-row" key={doc.id}>
          <div>
            <StatusBadge status={doc.docType} items={DOCUMENT_TYPES} />
            <strong>
              {doc.name} v{doc.version}
            </strong>
            <small>{doc.fileName}</small>
          </div>
          <button
            className="cc-button"
            onClick={async () => {
              try {
                saveBlob(await documentService.download(doc.id), doc.fileName);
              } catch (e) {
                onError(messageOf(e));
              }
            }}
          >
            Download
          </button>
          <button
            className="cc-button"
            disabled={saving}
            onClick={() => attach(selectedIds.filter((id) => id !== doc.id))}
          >
            Remove
          </button>
        </div>
      ))}
      {!attached.length && <EmptyState title="No documents attached" />}
      {showAll && (
        <div className="ap-attach-list">
          {["RESUME", "COVER_LETTER", "OTHER"].map((type) => {
            const selected =
              attached.find((doc) => doc.docType === type)?.id || "";
            return (
              <label key={type}>
                {typeLabel(type)}
                {type === "OTHER" ? (
                  byType(type).map((doc) => (
                    <span className="ap-doc-option" key={doc.id}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(doc.id)}
                        onChange={(e) =>
                          attach(
                            e.target.checked
                              ? [...selectedIds, doc.id]
                              : selectedIds.filter((id) => id !== doc.id),
                          )
                        }
                      />
                      {doc.name} v{doc.version}
                    </span>
                  ))
                ) : (
                  <select
                    className="cc-select"
                    value={selected}
                    disabled={saving}
                    onChange={(e) => {
                      const next = selectedIds.filter(
                        (id) =>
                          attached.find((doc) => doc.id === id)?.docType !==
                          type,
                      );
                      if (e.target.value) next.push(Number(e.target.value));
                      attach(next);
                    }}
                  >
                    <option value="">No {typeLabel(type).toLowerCase()}</option>
                    {byType(type).map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name} v{doc.version} — {doc.fileName}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            );
          })}
        </div>
      )}
      <p className="tr-muted">
        Manage versions on the <Link to="/documents">Documents page</Link>.
      </p>
    </section>
  );
}

function ContactsTab({ application, onError, onRefresh }) {
  const [companyContacts, setCompanyContacts] = useState([]);
  const [allContacts, setAllContacts] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const linked = application.contacts || [];
  useEffect(() => {
    if (application.companyId)
      companyService
        .getContacts(application.companyId)
        .then(setCompanyContacts)
        .catch(() => setCompanyContacts([]));
  }, [application.companyId]);
  useEffect(() => {
    if (!showAll) return;
    const loadContacts = async () => {
      try {
        const all = [];
        let current = 0;
        let page;
        do {
          page = await contactService.list({ page: current, size: 100 });
          all.push(...(page.content || []));
          current += 1;
        } while (page.last === false && current < page.totalPages);
        setAllContacts(all);
      } catch (e) {
        onError(messageOf(e));
      }
    };
    loadContacts();
  }, [showAll, onError]);
  const available = showAll ? allContacts : companyContacts;
  const toggle = async (contact, checked) => {
    setSaving(true);
    const ids = new Set(linked.map((item) => item.id));
    checked ? ids.add(contact.id) : ids.delete(contact.id);
    try {
      await applicationService.setContacts(application.id, Array.from(ids));
      await onRefresh();
    } catch (e) {
      onError(messageOf(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="ap-subsection">
      <div className="tr-section-head">
        <h2>Contacts</h2>
        <label className="ap-toggle">
          <input
            type="checkbox"
            checked={showAll}
            onChange={(e) => setShowAll(e.target.checked)}
          />
          Show all contacts
        </label>
      </div>
      {linked.length > 0 && (
        <div className="ap-linked-list">
          {linked.map((contact) => (
            <div key={contact.id}>
              <strong>{contact.name}</strong>
              <span>
                {contact.contactRole || ""}{" "}
                {contact.email ? `· ${contact.email}` : ""}
              </span>
              <button
                className="cc-button"
                disabled={saving}
                onClick={() => toggle(contact, false)}
              >
                Unlink
              </button>
            </div>
          ))}
        </div>
      )}
      <h3>Link a contact</h3>
      {available.map((contact) => (
        <label className="ap-contact-option" key={contact.id}>
          <input
            type="checkbox"
            disabled={saving || linked.some((item) => item.id === contact.id)}
            checked={linked.some((item) => item.id === contact.id)}
            onChange={(e) => toggle(contact, e.target.checked)}
          />
          <span>
            <strong>{contact.name}</strong>
            <small>
              {contact.companyName || contact.company?.name || ""}
              {contact.contactRole ? ` · ${contact.contactRole}` : ""}
            </small>
          </span>
        </label>
      ))}
      {!available.length && (
        <EmptyState
          title={showAll ? "No contacts found" : "No contacts for this company"}
        >
          <button className="cc-button" onClick={() => setShowAll(true)}>
            Browse all contacts
          </button>
        </EmptyState>
      )}
      {!showAll && <Link to="/contacts">Add a contact</Link>}
    </section>
  );
}

export default function ApplicationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [detail, changes] = await Promise.all([
        applicationService.getById(id),
        applicationService.history(id),
      ]);
      setApplication(detail);
      setHistory(
        [...(changes || detail.statusHistory || [])].sort(
          (a, b) => new Date(b.changedAt) - new Date(a.changedAt),
        ),
      );
      setNotFound(false);
    } catch (e) {
      if (e.status === 404) setNotFound(true);
      else setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);
  const setErrorSafe = useCallback((message) => setError(message), []);
  const statusChange = async (status) => {
    const before = application;
    setApplication((a) => ({ ...a, status }));
    try {
      const column = await applicationService.updateStatus(id, { status });
      const updated = column?.applications?.find(
        (item) => item.id === Number(id) || String(item.id) === String(id),
      );
      setApplication((a) => ({ ...a, ...updated, status }));
      const changes = await applicationService.history(id);
      setHistory(
        [...(changes || [])].sort(
          (a, b) => new Date(b.changedAt) - new Date(a.changedAt),
        ),
      );
    } catch (e) {
      setApplication(before);
      setError(messageOf(e));
    }
  };
  const editSave = async (body) => {
    const saved = await applicationService.update(id, body);
    setApplication(saved);
    setEditing(false);
    load();
  };
  const remove = async () => {
    try {
      await applicationService.remove(id);
      navigate("/applications");
    } catch (e) {
      if (e.status === 404) navigate("/applications");
      else setError(messageOf(e));
    }
  };

  if (loading)
    return (
      <main className="ap-page tr-page">
        <Spinner label="Loading application…" />
      </main>
    );
  if (notFound)
    return (
      <main className="ap-page tr-page">
        <EmptyState title="Application not found">
          <Link to="/applications">Back to applications</Link>
        </EmptyState>
      </main>
    );
  if (!application)
    return (
      <main className="ap-page tr-page">
        <div className="tr-alert">
          {error || "Could not load application."}
          <Link to="/applications">Back to applications</Link>
        </div>
      </main>
    );
  const company = application.company || {};
  const orderedEvents = [...(application.events || [])].sort(
    (a, b) => new Date(a.eventAt) - new Date(b.eventAt),
  );
  const initial = {
    ...application,
    companyId: application.companyId || company.id || null,
    companyName: application.companyName || company.name || "",
  };
  return (
    <main className="ap-page tr-page">
      <Link className="ap-back" to="/applications">
        ← Applications
      </Link>
      {error && (
        <div className="tr-alert">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
      <header className="ap-detail-header">
        <div>
          <p>
            {application.companyId || company.id ? (
              <Link
                to={`/companies?companyId=${application.companyId || company.id}`}
              >
                {application.companyName || company.name}
              </Link>
            ) : (
              application.companyName
            )}
          </p>
          <h1>{application.roleTitle}</h1>
          <div className="ap-detail-meta">
            <StatusBadge
              status={application.status}
              items={APPLICATION_STATUSES}
            />
            <span>
              {formatSalaryRange(
                application.salaryMin,
                application.salaryMax,
                application.salaryCurrency,
                application.salaryPeriod,
              )}
            </span>
            {application.location && <span>{application.location}</span>}
          </div>
        </div>
        <div className="ap-detail-actions">
          <select
            aria-label="Application stage"
            className="cc-select"
            value={application.status}
            onChange={(e) => statusChange(e.target.value)}
          >
            {APPLICATION_STATUSES.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
          <button className="cc-button" onClick={() => setEditing(true)}>
            Edit
          </button>
          <ConfirmButton
            onConfirm={remove}
            message="Delete this application? Its history, events, and notes will also be deleted."
          />
        </div>
      </header>
      <nav className="ap-tabs">
        {tabs.map((name) => (
          <button
            key={name}
            className={tab === name ? "active" : ""}
            onClick={() => setTab(name)}
          >
            {name}
            {name === "Events" && orderedEvents.length
              ? ` (${orderedEvents.length})`
              : ""}
          </button>
        ))}
      </nav>
      {tab === "Overview" && (
        <section className="ap-overview">
          <div className="ap-overview-grid">
            <div>
              <small>Company</small>
              <p>
                {application.companyId || company.id ? (
                  <Link
                    to={`/companies?companyId=${application.companyId || company.id}`}
                  >
                    {application.companyName || company.name}
                  </Link>
                ) : (
                  application.companyName
                )}
              </p>
            </div>
            <div>
              <small>Stage</small>
              <p>
                <StatusBadge
                  status={application.status}
                  items={APPLICATION_STATUSES}
                />
              </p>
            </div>
            <div>
              <small>Salary</small>
              <p>
                {formatSalaryRange(
                  application.salaryMin,
                  application.salaryMax,
                  application.salaryCurrency,
                  application.salaryPeriod,
                )}
              </p>
            </div>
            <div>
              <small>Location / mode</small>
              <p>
                {[application.location, application.workMode]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </p>
            </div>
            <div>
              <small>Posting date</small>
              <p>{formatDate(application.postingDate)}</p>
            </div>
            <div>
              <small>Applied date</small>
              <p>{formatDate(application.appliedDate)}</p>
            </div>
            <div>
              <small>Source</small>
              <p>{application.source || "—"}</p>
            </div>
            <div>
              <small>Updated</small>
              <p>{timeAgo(application.updatedAt)}</p>
            </div>
            <div className="tr-span">
              <small>Job link</small>
              <p>
                {validUrl(application.jobUrl) ? (
                  <a
                    href={application.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {application.jobUrl}
                  </a>
                ) : (
                  "—"
                )}
              </p>
            </div>
            <div className="tr-span">
              <small>Job description</small>
              <p className="tr-pre">{application.jobDescription || "—"}</p>
            </div>
            <div className="tr-span">
              <small>Notes</small>
              <p className="tr-pre">{application.notes || "—"}</p>
            </div>
          </div>
        </section>
      )}
      {tab === "Timeline" && (
        <section className="ap-timeline">
          {history.map((item) => (
            <article key={item.id}>
              <i />
              <div>
                <strong>
                  {item.fromStatus
                    ? `${APPLICATION_STATUSES.find((s) => s.value === item.fromStatus)?.label || item.fromStatus} → ${APPLICATION_STATUSES.find((s) => s.value === item.toStatus)?.label || item.toStatus}`
                    : `Created as ${APPLICATION_STATUSES.find((s) => s.value === item.toStatus)?.label || item.toStatus}`}
                </strong>
                <small>{timeAgo(item.changedAt)}</small>
              </div>
            </article>
          ))}
          {!history.length && <EmptyState title="No status history yet" />}
        </section>
      )}
      {tab === "Events" && (
        <EventsTab application={application} onError={setErrorSafe} />
      )}
      {tab === "Notes" && (
        <NotesTab application={application} onError={setErrorSafe} />
      )}
      {tab === "Documents" && (
        <DocumentsTab
          application={application}
          onError={setErrorSafe}
          onRefresh={load}
        />
      )}
      {tab === "Contacts" && (
        <ContactsTab
          application={application}
          onError={setErrorSafe}
          onRefresh={load}
        />
      )}
      {editing && (
        <Modal title="Edit application" onClose={() => setEditing(false)} wide>
          <ApplicationForm
            initial={initial}
            onSave={editSave}
            onClose={() => setEditing(false)}
          />
        </Modal>
      )}
    </main>
  );
}
