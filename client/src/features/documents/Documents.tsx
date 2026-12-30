import { useState } from "react";
import { DOCUMENT_TYPES } from "../../shared/constants";
import { errorMessage } from "../../shared/errorText";
import { formatInstant } from "../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  Modal,
  Spinner,
  StatusBadge,
  saveBlob,
} from "../../shared/ui/Shared";
import { useAlert } from "../../shared/useAlert";
import { documentService, type StoredDocument } from "./api";
import { EditDocument } from "./EditDocument";
import { useDeleteDocument, useDocuments } from "./queries";
import { UploadPanel } from "./UploadPanel";
import "../../shared/ui/tracker.css";

const bytes = (size = 0) =>
  size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / 1024 / 1024).toFixed(1)} MB`;

// the versions of each document of one type, newest first
const groupsOf = (documents: StoredDocument[], type: string) =>
  Object.values(
    documents
      .filter((doc) => doc.docType === type)
      .reduce<Record<string, StoredDocument[]>>((groups, doc) => {
        groups[doc.name] ||= [];
        groups[doc.name].push(doc);
        return groups;
      }, {}),
  ).map((versions) => versions.sort((a, b) => b.version - a.version));

export default function Documents() {
  const { documents, loading, failure } = useDocuments();
  const [editing, setEditing] = useState<StoredDocument | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [error, setError] = useAlert(failure);
  const deleteDocument = useDeleteDocument();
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
      <UploadPanel documents={documents} onError={setError} />
      {loading ? (
        <Spinner label="Loading documents…" />
      ) : (
        DOCUMENT_TYPES.map((type) => {
          const groups = groupsOf(documents, type.value);
          return (
            <section className="dc-type-section" key={type.value}>
              <h2>
                <StatusBadge status={type.value} items={DOCUMENT_TYPES} />{" "}
                <span>{groups.length}</span>
              </h2>
              {!groups.length ? (
                <EmptyState
                  title={`No ${type.label.toLowerCase()}s uploaded`}
                />
              ) : (
                groups.map((versions) => {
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
                                    setError(errorMessage(e));
                                  }
                                }}
                              >
                                Download
                              </button>
                              <button
                                className="cc-button"
                                onClick={() => setEditing(doc)}
                              >
                                Edit
                              </button>
                              <ConfirmButton
                                onConfirm={async () => {
                                  try {
                                    await deleteDocument.mutateAsync(doc.id);
                                  } catch (e) {
                                    setError(errorMessage(e));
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
          );
        })
      )}
      {editing && (
        <Modal title="Edit document details" onClose={() => setEditing(null)}>
          <EditDocument item={editing} onClose={() => setEditing(null)} />
        </Modal>
      )}
    </main>
  );
}
