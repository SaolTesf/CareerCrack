import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { APPLICATION_STATUSES } from "../../../shared/constants";
import { StatusBadge } from "../../../shared/ui/Shared";
import { timeAgo } from "../../../shared/formatters";
import type { Dashboard } from "../../dashboard/api";
import type { SourceStatus } from "../useHomeData";

interface RecentProblem {
  id: number;
  title: string;
  difficulty?: string | null;
  status?: string;
  updatedAt: string;
}

const PROBLEM_STATUSES = [
  { value: "TODO", label: "To do" },
  { value: "ATTEMPTED", label: "Attempted" },
  { value: "REVIEW", label: "Review" },
  { value: "SOLVED", label: "Solved" },
  { value: "MASTERED", label: "Mastered" },
];

const RecentList = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section className="hm-recent-list">
    <h3>{title}</h3>
    {children}
  </section>
);

export const RecentActivity = ({
  dashboard,
  problems = [],
  dashboardStatus,
  problemsStatus,
  onRetryDashboard,
  onRetryProblems,
  now = new Date(),
}: {
  dashboard?: Partial<Dashboard> | null;
  problems?: RecentProblem[];
  dashboardStatus?: SourceStatus;
  problemsStatus?: SourceStatus;
  onRetryDashboard?: () => void;
  onRetryProblems?: () => void;
  now?: Date;
}) => {
  const recentProblems = [...problems]
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    )
    .slice(0, 5);
  return (
    <section className="hm-card hm-recent-activity">
      <h2>Recent activity</h2>
      <RecentList title="Recent applications">
        {dashboardStatus?.state === "loading" ? (
          <p className="hm-muted">Loading applications…</p>
        ) : dashboardStatus?.state === "error" ? (
          <div className="hm-section-error" role="alert">
            <span>{dashboardStatus.message}</span>
            <button
              type="button"
              className="hm-text-button"
              onClick={onRetryDashboard}
            >
              Try again
            </button>
          </div>
        ) : dashboard?.recentApplications?.length ? (
          <ul className="hm-recent-rows">
            {dashboard.recentApplications.slice(0, 5).map((application) => (
              <li key={application.id}>
                <Link to={`/applications/${application.id}`}>
                  <strong>
                    {[application.companyName, application.roleTitle]
                      .filter(Boolean)
                      .join(", ")}
                  </strong>
                  <small>updated {timeAgo(application.updatedAt, now)}</small>
                </Link>
                <StatusBadge
                  status={application.status}
                  items={APPLICATION_STATUSES}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="hm-empty">
            No applications yet. <Link to="/applications?new=1">Add one</Link>.
          </p>
        )}
      </RecentList>
      <RecentList title="Recent problems">
        {problemsStatus?.state === "loading" ? (
          <p className="hm-muted">Loading problems…</p>
        ) : problemsStatus?.state === "error" ? (
          <div className="hm-section-error" role="alert">
            <span>{problemsStatus.message}</span>
            <button
              type="button"
              className="hm-text-button"
              onClick={onRetryProblems}
            >
              Try again
            </button>
          </div>
        ) : recentProblems.length ? (
          <ul className="hm-recent-rows hm-problem-rows">
            {recentProblems.map((problem) => (
              <li key={problem.id}>
                <Link to="/problems">
                  <strong>{problem.title}</strong>
                  <small>{problem.difficulty || "Difficulty not set"}</small>
                </Link>
                <StatusBadge status={problem.status} items={PROBLEM_STATUSES} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="hm-empty">No problems yet.</p>
        )}
      </RecentList>
    </section>
  );
};
