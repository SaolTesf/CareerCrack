import { APPLICATION_STATUSES } from "../../../shared/constants";
import {
  formatDate,
  formatSalaryRange,
  timeAgo,
} from "../../../shared/formatters";
import { isWebLink } from "../../../shared/links";
import { StatusBadge } from "../../../shared/ui/Shared";
import type { Application } from "../api";
import { CompanyLink } from "./CompanyLink";

export const Overview = ({ application }: { application: Application }) => (
  <section className="ap-overview">
    <div className="ap-overview-grid">
      <div>
        <small>Company</small>
        <p>
          <CompanyLink application={application} />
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
          {isWebLink(application.jobUrl) ? (
            <a
              href={application.jobUrl as string}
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
);
