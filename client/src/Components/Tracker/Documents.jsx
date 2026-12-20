import React, { useEffect, useMemo, useState } from "react";
import { documentService } from "../../services/documentService";
import { DOCUMENT_TYPES } from "../../constants/tracker";
import { formatInstant, toApiBody } from "../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  FieldError,
  Modal,
  Spinner,
  StatusBadge,
  saveBlob,
} from "../Shared/Shared";
import "./tracker.css";

const LIMIT = 10 * 1024 * 1024;
const messageOf = (error) =>
  error?.message || "Something went wrong. Please try again.";
const bytes = (size = 0) =>
  size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / 1024 / 1024).toFixed(1)} MB`;
const fileTypeAllowed = (file) => /\.(pdf|doc|docx)$/i.test(file?.name || "");

function EditDocument({ document, onSave, onClose }) {
  const [form, setForm] = useState({
    name: document.name,
    notes: document.notes || "",
  });
  const [errors, setErrors] = useState({});
  const submit = async (e) => {
    e.preventDefault();
    try {
      await onSave(toApiBody(form));
      onClose();
    } catch (error) {
      setErrors(error.fieldErrors || {});
      if (!error.fieldErrors) window.alert(messageOf(error));
    }
  };
  return (
    <form className="tr-form" onSubmit={submit}>
      <label className="tr-span">
        Name
        <input
          className="cc-input"
          maxLength={255}
          required
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <FieldError errors={errors} name="name" />
      </label>
      <label className="tr-span">
        Notes
        <textarea
          className="cc-textarea"
          maxLength={5000}
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
        />
        <FieldError errors={errors} name="notes" />
      </label>
      <div className="tr-actions tr-span">
        <button className="cc-button" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="cc-button primary">Save</button>
      </div>
    </form>
  );
}

export default function Documents() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState(null);
  const [docType, setDocType] = useState("RESUME");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [modal, setModal] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [error, setError] = useState("");
  const load = () => {
    setLoading(true);
    documentService
      .list()
      .then((rows) => setDocuments(rows || []))
      .catch((e) => setError(messageOf(e)))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
  }, []);
  const types = useMemo(() => DOCUMENT_TYPES, []);
  const suggestions = [
    ...new Set(
      documents
        .filter((item) => item.docType === docType)
        .map((item) => item.name),
    ),
  ];
  const existing = documents.filter(
    (item) =>
      item.docType === docType &&
      item.name.toLowerCase() === name.trim().toLowerCase(),
  );
  const nextVersion =
    existing.reduce((max, item) => Math.max(max, item.version || 0), 0) + 1;
  const grouped = types.map((type) => ({
    ...type,
    groups: Object.values(
      documents
        .filter((doc) => doc.docType === type.value)
        .reduce((acc, doc) => {
          acc[doc.name] ||= [];
          acc[doc.name].push(doc);
          return acc;
        }, {}),
    ).map((versions) => versions.sort((a, b) => b.version - a.version)),
  }));
  const upload = async (event) => {
    event.preventDefault();
    setErrors({});
    if (!file) {
      setErrors({ file: "Select a file to upload." });
      return;
    }
    if (!fileTypeAllowed(file)) {
      setErrors({ file: "Only PDF, DOC and DOCX files are supported." });
      return;
    }
    if (file.size > LIMIT) {
      setErrors({ file: "The file is too large (limit 10 MB)." });
      return;
    }
    if (!name.trim()) {
      setErrors({ name: "Document name is required." });
      return;
    }
    const body = new FormData();
    body.append("file", file);
    body.append("docType", docType);
    body.append("name", name.trim());
    if (notes.trim()) body.append("notes", notes.trim());
    setUploading(true);
    try {
      await documentService.upload(body);
      setFile(null);
      setName("");
      setNotes("");
      load();
    } catch (e) {
      setErrors(e.fieldErrors || {});
      if (!e.fieldErrors) setError(messageOf(e));
    } finally {
      setUploading(false);
    }
  };
  return (
    <main className="dc-page tr-page">
      <header className="tr-header">
        <div>
          <h1>Documents</h1>
          <p>Keep tailored resume and cover letter versions ready to use.</p>
        </div>
      </header>
      {error && (
        <div className="tr-alert">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
      <section className="dc-upload-panel">
        <h2>Upload a version</h2>
        <form className="tr-form" onSubmit={upload}>
          <label>
            Document type
            <select
              className="cc-select"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
            >
              {DOCUMENT_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
            <FieldError errors={errors} name="docType" />
          </label>
          <label>
            Name
            <input
              className="cc-input"
              list="dc-name-suggestions"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={255}
              placeholder="e.g. Backend resume"
            />
            <datalist id="dc-name-suggestions">
              {suggestions.map((item) => (
                <option value={item} key={item} />
              ))}
            </datalist>
            {existing.length > 0 && (
              <small>This will be version {nextVersion}.</small>
            )}
            <FieldError errors={errors} name="name" />
          </label>
          <label className="tr-span">
            File
            <input
              className="cc-input"
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <small>PDF, DOC or DOCX · maximum 10 MB</small>
            <FieldError errors={errors} name="file" />
          </label>
          <label className="tr-span">
            Version notes
            <textarea
              className="cc-textarea"
              maxLength={5000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What changed in this version?"
            />
            <FieldError errors={errors} name="notes" />
          </label>
          <div className="tr-actions tr-span">
            <button
              className="cc-button primary"
              disabled={uploading || documents.length >= 200}
            >
              {uploading
                ? "Uploading…"
                : documents.length >= 200
                  ? "Document limit reached"
                  : "Upload document"}
            </button>
          </div>
        </form>
        {documents.length >= 200 && (
          <small className="cc-field-error">
            You have reached the 200 document limit.
          </small>
        )}
      </section>
      {loading ? (
        <Spinner label="Loading documents…" />
      ) : (
        grouped.map((type) => (
          <section className="dc-type-section" key={type.value}>
            <h2>
              <StatusBadge status={type.value} items={DOCUMENT_TYPES} />{" "}
              <span>{type.groups.length}</span>
            </h2>
            {!type.groups.length ? (
              <EmptyState title={`No ${type.label.toLowerCase()}s uploaded`} />
            ) : (
              type.groups.map((versions) => {
                const key = `${type.value}-${versions[0].name}`;
                return (
                  <article className="dc-group" key={key}>
                    <button
                      className="dc-group-head"
                      aria-expanded={!!expanded[key]}
                      onClick={() =>
                        setExpanded((v) => ({ ...v, [key]: !v[key] }))
                      }
                    >
                      <span>
                        <strong>{versions[0].name}</strong>
                        <small>
                          {versions.length} version
                          {versions.length === 1 ? "" : "s"}
                        </small>
                      </span>
                      <b>{expanded[key] ? "−" : "+"}</b>
                    </button>
                    {expanded[key] &&
                      versions.map((doc) => (
                        <div className="dc-version" key={doc.id}>
                          <div className="dc-version-info">
                            <strong>Version {doc.version}</strong>
                            <span>{doc.fileName}</span>
                            <small>
                              {bytes(doc.fileSize)} · Uploaded{" "}
                              {formatInstant(doc.createdAt)}
                            </small>
                            {doc.notes && <p>{doc.notes}</p>}
                          </div>
                          <div className="tr-row-actions">
                            <button
                              className="cc-button"
                              onClick={async () => {
                                try {
                                  saveBlob(
                                    await documentService.download(doc.id),
                                    doc.fileName,
                                  );
                                } catch (e) {
                                  setError(messageOf(e));
                                }
                              }}
                            >
                              Download
                            </button>
                            <button
                              className="cc-button"
                              onClick={() => setModal({ document: doc })}
                            >
                              Edit
                            </button>
                            <ConfirmButton
                              onConfirm={async () => {
                                try {
                                  await documentService.remove(doc.id);
                                  load();
                                } catch (e) {
                                  setError(messageOf(e));
                                }
                              }}
                              message="Delete this document version?"
                            />
                          </div>
                        </div>
                      ))}
                  </article>
                );
              })
            )}
          </section>
        ))
      )}
      {modal && (
        <Modal title="Edit document details" onClose={() => setModal(null)}>
          <EditDocument
            document={modal.document}
            onSave={(body) =>
              documentService.update(modal.document.id, body).then(load)
            }
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </main>
  );
}
