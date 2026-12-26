import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { eventService } from "../../services/eventService";
import { errorText } from "../../shared/errorText";
import { computeProblemStats } from "../../utils/problemStats";
import {
  activeApplicationCount,
  attentionSummary,
  greetingFor,
  onboardingSteps,
} from "./homeUtils";
import { useHomeData } from "./useHomeData";
import { ComingUp } from "./components/ComingUp";
import { OnboardingChecklist } from "./components/OnboardingChecklist";
import { PrepProgress } from "./components/PrepProgress";
import { QuickActions } from "./components/QuickActions";
import { RecentActivity } from "./components/RecentActivity";
import { StatTile } from "./components/StatTile";
import "./Home.css";

const dismissedKeyFor = (userId) => `careercrack.onboardingDismissed.${userId}`;

const readDismissed = (userId) => {
  if (!userId) return false;
  try {
    return localStorage.getItem(dismissedKeyFor(userId)) === "true";
  } catch {
    return false;
  }
};

const todayLabel = (date) =>
  new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(date);

export const Home = () => {
  const { user } = useAuth();
  const { dashboard, problems, resumes, status, reload } = useHomeData();
  const [toast, setToast] = useState("");
  const [dismissed, setDismissed] = useState(() => readDismissed(user?.id));
  const [hiddenEvents, setHiddenEvents] = useState(() => new Set());
  const toastTimer = useRef();
  const name = user?.firstName?.trim() || user?.username?.trim() || "";
  const now = new Date();
  const funnel = dashboard?.funnel || {};
  const upcoming = dashboard?.upcomingEvents || [];
  const overdue = dashboard?.overdueEvents || [];
  const attention = attentionSummary(upcoming, overdue, now);
  const problemStats = useMemo(() => computeProblemStats(problems), [problems]);

  useEffect(() => {
    setDismissed(readDismissed(user?.id));
  }, [user?.id]);

  useEffect(
    () => () => {
      clearTimeout(toastTimer.current);
    },
    [],
  );

  const notify = (message) => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(""), 4000);
  };

  const done = async (event) => {
    setHiddenEvents((current) => new Set(current).add(event.id));
    try {
      await eventService.setCompleted(event.id, true);
      reload("dashboard");
    } catch (error) {
      setHiddenEvents((current) => {
        const next = new Set(current);
        next.delete(event.id);
        return next;
      });
      notify(errorText(error));
    }
  };

  const dismissChecklist = () => {
    if (!user?.id) return;
    try {
      localStorage.setItem(dismissedKeyFor(user.id), "true");
      setDismissed(true);
    } catch {
      notify("Could not save your checklist dismissal on this device.");
    }
  };

  const allReady = Object.values(status).every(
    (item) => item.state === "ready",
  );
  const onboarding = onboardingSteps({
    applicationTotal: funnel.total || 0,
    resumeCount: resumes.length,
    problemTotal: problems.length,
    eventCount: upcoming.length + overdue.length,
  });
  const showOnboarding =
    allReady && onboarding.done < onboarding.steps.length && !dismissed;
  const filteredUpcoming = upcoming.filter(
    (event) => !hiddenEvents.has(event.id),
  );
  const filteredOverdue = overdue.filter(
    (event) => !hiddenEvents.has(event.id),
  );
  const date = new Date();

  return (
    <main className="hm-page">
      <header className="hm-header">
        <div>
          <h1>{greetingFor(date, name)}</h1>
          <p>{todayLabel(date)}</p>
        </div>
        <button
          type="button"
          className="hm-button"
          onClick={() => {
            setHiddenEvents(new Set());
            reload();
          }}
          aria-label="Refresh Home data"
        >
          Refresh
        </button>
      </header>

      {status.dashboard.state === "ready" &&
      (attention.overdue > 0 || attention.soon > 0) ? (
        <section className="hm-attention" aria-label="Items needing attention">
          {attention.overdue > 0 ? (
            <Link className="hm-attention-overdue" to="/calendar">
              {attention.overdue >= 10
                ? "10+ overdue"
                : `${attention.overdue} overdue`}
            </Link>
          ) : null}
          {attention.soon > 0 ? (
            <Link className="hm-attention-soon" to="/calendar">
              {attention.soon} in the next 48 hours
            </Link>
          ) : null}
        </section>
      ) : null}

      <QuickActions />

      {status.resumes.state === "loading" ? (
        <div className="hm-resume-loading" aria-busy="true">
          Checking resume status…
        </div>
      ) : status.resumes.state === "error" ? (
        <div className="hm-resume-error" role="alert">
          <span>Could not check for a resume: {status.resumes.message}</span>
          <button
            type="button"
            className="hm-text-button"
            onClick={() => reload("resumes")}
          >
            Try again
          </button>
        </div>
      ) : null}

      {showOnboarding ? (
        <OnboardingChecklist
          progress={onboarding}
          onDismiss={dismissChecklist}
        />
      ) : null}

      <section className="hm-stat-grid" aria-label="At a glance">
        <StatTile
          label="Active applications"
          value={activeApplicationCount(dashboard?.byStatus)}
          href="/applications"
          status={status.dashboard}
          onRetry={() => reload("dashboard")}
        />
        <StatTile
          label="Interviews"
          value={funnel.interviewed ?? 0}
          detail={
            funnel.interviewRate == null
              ? "—"
              : `${Math.round(funnel.interviewRate * 100)}% of applications`
          }
          href="/dashboard"
          status={status.dashboard}
          onRetry={() => reload("dashboard")}
        />
        <StatTile
          label="Offers"
          value={funnel.offers ?? 0}
          detail={
            funnel.offerRate == null
              ? "—"
              : `${Math.round(funnel.offerRate * 100)}% of applications`
          }
          href="/dashboard"
          status={status.dashboard}
          onRetry={() => reload("dashboard")}
        />
        <StatTile
          label="Problems solved"
          value={`${problemStats.done} of ${problemStats.total}`}
          href="/problems"
          status={status.problems}
          onRetry={() => reload("problems")}
        />
      </section>

      <section className="hm-two-columns">
        <ComingUp
          upcoming={filteredUpcoming}
          overdue={filteredOverdue}
          status={status.dashboard}
          onRetry={() => reload("dashboard")}
          onDone={done}
        />
        <RecentActivity
          dashboard={dashboard}
          problems={problems}
          dashboardStatus={status.dashboard}
          problemsStatus={status.problems}
          onRetryDashboard={() => reload("dashboard")}
          onRetryProblems={() => reload("problems")}
          now={now}
        />
      </section>

      <PrepProgress
        problems={problems}
        status={status.problems}
        onRetry={() => reload("problems")}
      />

      {toast ? (
        <div className="hm-toast" role="alert">
          {toast}
        </div>
      ) : null}
    </main>
  );
};
