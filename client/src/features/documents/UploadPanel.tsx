import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, type FieldErrors } from "../../api/client";
import { DOCUMENT_TYPES, type DocumentType } from "../../shared/constants";
import { errorMessage } from "../../shared/errorText";
import { FieldError } from "../../shared/ui/Shared";
import type { StoredDocument } from "./api";
import { useUploadDocument } from "./queries";

const SIZE_LIMIT = 10 * 1024 * 1024;
// what the server allows one account to keep (app.storage.max-documents-per-user)
const COUNT_LIMIT = 10;
const fileTypeAllowed = (file: File) => /\.(pdf|doc|docx)$/i.test(file.name);

export function UploadPanel({
  documents,
  onError,
}: {
  // the versions there are already
  documents: StoredDocument[];
  onError: (message: string) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [docType, setDocType] = useState<DocumentType>("RESUME");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [uploading, setUploading] = useState(false);
  const uploadDocument = useUploadDocument();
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
  const full = documents.length >= COUNT_LIMIT;
  const upload = async (event: FormEvent) => {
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
    if (file.size > SIZE_LIMIT) {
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
      await uploadDocument.mutateAsync(body);
      setFile(null);
      setName("");
      setNotes("");
    } catch (error) {
      const fieldErrors = error instanceof ApiError ? error.fieldErrors : null;
      setErrors(fieldErrors || {});
      if (!fieldErrors) onError(errorMessage(error));
    } finally {
      setUploading(false);
    }
  };
  return (
    <section className="dc-upload-panel">
      <h2>Upload a version</h2>
      <form className="tr-form" onSubmit={upload}>
        <label>
          Document type
          <select
            className="cc-select"
            value={docType}
            onChange={(e) => setDocType(e.target.value as DocumentType)}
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
          <button className="cc-button primary" disabled={uploading || full}>
            {uploading
              ? "Uploading…"
              : full
                ? "Document limit reached"
                : "Upload document"}
          </button>
        </div>
      </form>
      {full && (
        <small className="cc-field-error">
          You have reached the {COUNT_LIMIT} document limit.
        </small>
      )}
    </section>
  );
}
