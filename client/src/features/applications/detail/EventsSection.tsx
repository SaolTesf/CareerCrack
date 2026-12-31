import { useState } from "react";
import { EVENT_TYPES } from "../../../shared/constants";
import { errorMessage } from "../../../shared/errorText";
import { formatInstant } from "../../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  Modal,
  Spinner,
  StatusBadge,
} from "../../../shared/ui/Shared";
import type { CalendarEvent, EventBody } from "../../calendar/api";
import EventForm from "../../calendar/EventForm";
import {
  useApplicationEvents,
  useCompleteEvent,
  useDeleteEvent,
  useSaveEvent,
} from "../../calendar/queries";
import type { Application } from "../api";
import { useReported } from "./useReported";

export const EventsSection = ({
  application,
  onError,
}: {
  application: Application;
  onError: (message: string) => void;
}) => {
  const { events, loading, failure } = useApplicationEvents(application.id);
  useReported(failure, onError);
  const save = useSaveEvent();
  const remove = useDeleteEvent();
  const complete = useCompleteEvent();
  const [modal, setModal] = useState<{ event?: CalendarEvent } | null>(null);
  const report = (error: unknown) => onError(errorMessage(error));
  const saveEvent = (body: EventBody, id?: number) =>
    save.mutateAsync({ applicationId: application.id, id, body });
  const soonestFirst = [...events].sort(
    (a, b) => new Date(a.eventAt).getTime() - new Date(b.eventAt).getTime(),
  );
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
        soonestFirst.map((event) => {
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
                  onChange={() =>
                    complete(event, !event.completed).catch(report)
                  }
                />
                Done
              </label>
              <button className="cc-button" onClick={() => setModal({ event })}>
                Edit
              </button>
              <ConfirmButton
                onConfirm={() => {
                  remove
                    .mutateAsync({
                      applicationId: application.id,
                      id: event.id,
                    })
                    .catch(report);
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
            onSave={(body) => saveEvent(body, modal.event?.id)}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </section>
  );
};
