import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError } from "../../api/client";
import { isRecordId } from "../../shared/ids";
import { APPLICATION_STATUSES } from "../../shared/constants";
import { errorMessage } from "../../shared/errorText";
import { formatSalaryRange } from "../../shared/formatters";
import {
  ConfirmButton,
  EmptyState,
  Modal,
  Spinner,
  StatusBadge,
} from "../../shared/ui/Shared";
import { useAlert } from "../../shared/useAlert";
import type { ApplicationBody } from "./api";
import { ApplicationForm } from "./ApplicationForm";
import { CompanyLink } from "./detail/CompanyLink";
import { ContactsSection } from "./detail/ContactsSection";
import { DocumentsSection } from "./detail/DocumentsSection";
import { EventsSection } from "./detail/EventsSection";
import { NotesSection } from "./detail/NotesSection";
import { Overview } from "./detail/Overview";
import { Timeline } from "./detail/Timeline";
import {
  useApplicationPage,
  useChangeStage,
  useDeleteApplication,
  useUpdateApplication,
} from "./queries";
import "../../shared/ui/tracker.css";

const TABS = [
  "Overview",
  "Timeline",
  "Events",
  "Notes",
  "Documents",
  "Contacts",
] as const;

export default function ApplicationDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [editing, setEditing] = useState(false);
  const { application, history, loading, failure } = useApplicationPage(id);
  const notFound = !isRecordId(id) || failure?.status === 404;
  // an application that is not there is shown as such, not as an alert
  const [error, setError] = useAlert(notFound ? null : failure);
  const changeStage = useChangeStage(id);
  const update = useUpdateApplication(id);
  const remove = useDeleteApplication();

  const report = (failed: unknown) => setError(errorMessage(failed));
  const editSave = async (body: ApplicationBody) => {
    await update.mutateAsync(body);
    setEditing(false);
  };
  const deleteApplication = async () => {
    try {
      await remove.mutateAsync(id);
      navigate("/applications");
    } catch (failed) {
      if (failed instanceof ApiError && failed.status === 404)
        navigate("/applications");
      else report(failed);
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
  const eventCount = application.events?.length;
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
            <CompanyLink application={application} />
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
            onChange={(e) =>
              changeStage.mutateAsync(e.target.value).catch(report)
            }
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
            onConfirm={deleteApplication}
            message="Delete this application? Its history, events, and notes will also be deleted."
          />
        </div>
      </header>
      <nav className="ap-tabs">
        {TABS.map((name) => (
          <button
            key={name}
            className={tab === name ? "active" : ""}
            onClick={() => setTab(name)}
          >
            {name}
            {name === "Events" && eventCount ? ` (${eventCount})` : ""}
          </button>
        ))}
      </nav>
      {tab === "Overview" && <Overview application={application} />}
      {tab === "Timeline" && <Timeline history={history} />}
      {tab === "Events" && (
        <EventsSection application={application} onError={setError} />
      )}
      {tab === "Notes" && (
        <NotesSection application={application} onError={setError} />
      )}
      {tab === "Documents" && (
        <DocumentsSection application={application} onError={setError} />
      )}
      {tab === "Contacts" && (
        <ContactsSection application={application} onError={setError} />
      )}
      {editing && (
        <Modal title="Edit application" onClose={() => setEditing(false)} wide>
          <ApplicationForm
            initial={{
              ...application,
              companyId:
                application.companyId || application.company?.id || null,
              companyName:
                application.companyName || application.company?.name || "",
            }}
            onSave={editSave}
            onClose={() => setEditing(false)}
          />
        </Modal>
      )}
    </main>
  );
}
