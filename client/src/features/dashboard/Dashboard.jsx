import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { dashboardService } from "./dashboardService";
import { eventService } from "../calendar/eventService";
import { APPLICATION_STATUSES } from "../../shared/constants";
import {
  formatDate,
  formatInstant,
  formatSalaryRange,
} from "../../shared/formatters";
import { EmptyState, Spinner, StatusBadge } from "../../shared/ui/Shared";
import "../../shared/ui/tracker.css";

const errorText = (error) =>
  error?.message || "Something went wrong. Please try again.";

function EventList({ title, events = [], overdue = false, onComplete }) {
  return (
    <section className={`db-list ${overdue ? "overdue" : ""}`}>
      <h2>{title}</h2>
      {!events.length ? (
        <EmptyState title={overdue ? "Nothing overdue" : "Nothing scheduled"} />
      ) : (
        events.map((event) => (
          <div className="db-event" key={event.id}>
            <label>
              <input
                type="checkbox"
                checked={event.completed}
                onChange={(e) => onComplete(event, e.target.checked)}
              />
            </label>
            <div>
              <Link to={`/applications/${event.applicationId}`}>
                <strong>{event.title}</strong>
              </Link>
              <small>
                {event.companyName} · {event.roleTitle}
              </small>
              <small>{formatInstant(event.eventAt)}</small>
            </div>
          </div>
        ))
      )}
    </section>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setLoading(true);
    dashboardService
      .get()
      .then(setData)
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);
  const complete = async (event, completed) => {
    const snapshot = data;
    setData((current) => ({
      ...current,
      upcomingEvents: (current.upcomingEvents || []).filter(
        (item) => !(item.id === event.id && completed),
      ),
      overdueEvents: (current.overdueEvents || []).filter(
        (item) => !(item.id === event.id && completed),
      ),
    }));
    try {
      await eventService.setCompleted(event.id, completed);
      load();
    } catch (e) {
      setData(snapshot);
      setError(errorText(e));
    }
  };
  if (loading && !data)
    return (
      <main className="db-page tr-page">
        <Spinner label="Loading dashboard…" />
      </main>
    );
  if (!data)
    return (
      <main className="db-page tr-page">
        <div className="tr-alert">{error || "Dashboard unavailable"}</div>
      </main>
    );
  const funnel = data.funnel || {};
  const kpis = [
    ["Total", funnel.total],
    ["Applied", funnel.applied],
    ["Interviewed", funnel.interviewed],
    ["Offers", funnel.offers],
    ["Rejected", funnel.rejected],
    ["Withdrawn", funnel.withdrawn],
    [
      "Interview rate",
      funnel.interviewRate == null
        ? "—"
        : `${(funnel.interviewRate * 100).toFixed(0)}%`,
    ],
    [
      "Offer rate",
      funnel.offerRate == null
        ? "—"
        : `${(funnel.offerRate * 100).toFixed(0)}%`,
    ],
  ];
  const maxWeekly = Math.max(
    1,
    ...(data.appliedPerWeek || []).map((week) => week.count || 0),
  );
  const maxStatus = Math.max(
    1,
    ...(data.byStatus || []).map((item) => item.count || 0),
  );
  return (
    <main className="db-page tr-page">
      <header className="tr-header">
        <div>
          <h1>Dashboard</h1>
          <p>Your job search at a glance.</p>
        </div>
        <Link className="cc-button primary" to="/applications">
          Applications
        </Link>
      </header>
      {error && (
        <div className="tr-alert">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
      {funnel.total === 0 ? (
        <div className="db-first">
          <EmptyState title="Your tracker is ready">
            <Link to="/applications">Add your first application</Link>
          </EmptyState>
        </div>
      ) : null}
      <section className="db-kpis">
        {kpis.map(([label, value]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{value ?? 0}</strong>
          </article>
        ))}
      </section>
      <section className="db-visuals">
        <article className="db-panel">
          <h2>Application funnel</h2>
          {[
            ["Applied", funnel.applied],
            ["Interviewed", funnel.interviewed],
            ["Offers", funnel.offers],
          ].map(([label, count]) => (
            <div className="db-funnel-row" key={label}>
              <span>{label}</span>
              <div>
                <i
                  style={{
                    width: `${funnel.applied ? Math.max(4, (count / funnel.applied) * 100) : 0}%`,
                  }}
                />
              </div>
              <strong>{count || 0}</strong>
            </div>
          ))}
        </article>
        <article className="db-panel">
          <h2>By stage</h2>
          {(data.byStatus || []).map((item) => {
            const status = APPLICATION_STATUSES.find(
              (s) => s.value === item.status,
            );
            return (
              <div className="db-stage-row" key={item.status}>
                <span>{status?.label || item.status}</span>
                <div>
                  <i
                    style={{
                      width: `${item.count ? Math.max(3, (item.count / maxStatus) * 100) : 0}%`,
                      background: status?.color,
                    }}
                  />
                </div>
                <strong>{item.count}</strong>
              </div>
            );
          })}
        </article>
      </section>
      <section className="db-panel db-weekly">
        <h2>Applications per week</h2>
        <div className="db-chart">
          {(data.appliedPerWeek || []).map((week) => (
            <div
              className="db-bar-col"
              key={week.weekStart}
              title={`${formatDate(week.weekStart)}: ${week.count}`}
            >
              <strong>{week.count}</strong>
              <i
                style={{
                  height: `${week.count ? Math.max(4, (week.count / maxWeekly) * 100) : 0}%`,
                }}
              />
              <small>
                {formatDate(week.weekStart, { month: "short", day: "numeric" })}
              </small>
            </div>
          ))}
        </div>
      </section>
      <section className="db-two-lists">
        <EventList
          title="Upcoming · next 14 days"
          events={data.upcomingEvents}
          onComplete={complete}
        />
        <EventList
          title="Overdue"
          events={data.overdueEvents}
          overdue
          onComplete={complete}
        />
      </section>
      <section className="db-panel db-recent">
        <div className="tr-section-head">
          <h2>Recent applications</h2>
          <Link to="/applications">View all</Link>
        </div>
        {(data.recentApplications || []).map((app) => (
          <Link
            className="db-recent-row"
            key={app.id}
            to={`/applications/${app.id}`}
          >
            <div>
              <strong>{app.roleTitle}</strong>
              <small>{app.companyName}</small>
            </div>
            <StatusBadge status={app.status} items={APPLICATION_STATUSES} />
            <span>
              {formatSalaryRange(
                app.salaryMin,
                app.salaryMax,
                app.salaryCurrency,
                app.salaryPeriod,
              )}
            </span>
          </Link>
        ))}
        {!data.recentApplications?.length && (
          <EmptyState title="No recent applications" />
        )}
      </section>
    </main>
  );
}
