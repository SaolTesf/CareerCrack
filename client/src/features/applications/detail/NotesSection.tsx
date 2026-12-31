import { useState } from "react";
import { ACTIVITY_TYPES } from "../../../shared/constants";
import { errorMessage } from "../../../shared/errorText";
import { formatInstant } from "../../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  Modal,
  Pagination,
  Spinner,
} from "../../../shared/ui/Shared";
import { useApplicationEvents } from "../../calendar/queries";
import type { Activity, ActivityBody, Application } from "../api";
import { useActivities, useDeleteActivity, useSaveActivity } from "../queries";
import { ActivityForm } from "./ActivityForm";
import { useReported } from "./useReported";

export const NotesSection = ({
  application,
  onError,
}: {
  application: Application;
  onError: (message: string) => void;
}) => {
  const [pageIndex, setPageIndex] = useState(0);
  const { page, loading, failure } = useActivities(application.id, pageIndex);
  useReported(failure, onError);
  // what a note can be about; if they cannot be had, there is just nothing to choose
  const { events } = useApplicationEvents(application.id);
  const save = useSaveActivity(application.id);
  const remove = useDeleteActivity(application.id);
  const [modal, setModal] = useState<{ note?: Activity } | null>(null);
  const saveNote = (body: ActivityBody, id?: number) =>
    save.mutateAsync({ id, body });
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
                onConfirm={() => {
                  remove
                    .mutateAsync(note.id)
                    .catch((error) => onError(errorMessage(error)));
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
            onSave={(body) => saveNote(body, modal.note?.id)}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </section>
  );
};
