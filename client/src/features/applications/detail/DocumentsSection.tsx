import { useState } from "react";
import { Link } from "react-router-dom";
import { DOCUMENT_TYPES, type DocumentType } from "../../../shared/constants";
import { errorMessage } from "../../../shared/errorText";
import { EmptyState, StatusBadge, saveBlob } from "../../../shared/ui/Shared";
import { documentService, type StoredDocument } from "../../documents/api";
import { useDocuments } from "../../documents/queries";
import type { Application } from "../api";
import { useLinkDocuments } from "../queries";
import { useReported } from "./useReported";

const typeLabel = (type: DocumentType) =>
  DOCUMENT_TYPES.find((x) => x.value === type)?.label || type;

export const DocumentsSection = ({
  application,
  onError,
}: {
  application: Application;
  onError: (message: string) => void;
}) => {
  const { documents, failure } = useDocuments();
  useReported(failure, onError);
  const link = useLinkDocuments(application.id);
  const saving = link.isPending;
  const [showAll, setShowAll] = useState(false);
  const attached = application.documents || [];
  const selectedIds = attached.map((doc) => doc.id);
  const byType = (type: DocumentType) =>
    documents.filter((doc) => doc.docType === type);
  const attach = (ids: number[]) => {
    if (ids.length > 20) {
      onError("An application can have at most 20 documents attached.");
      return;
    }
    link.mutateAsync(ids).catch((error) => onError(errorMessage(error)));
  };
  const download = async (doc: StoredDocument) => {
    try {
      saveBlob(await documentService.download(doc.id), doc.fileName);
    } catch (error) {
      onError(errorMessage(error));
    }
  };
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
          <button className="cc-button" onClick={() => download(doc)}>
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
          {(["RESUME", "COVER_LETTER", "OTHER"] as const).map((type) => {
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
};
