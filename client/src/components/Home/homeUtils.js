import { timeAgo as sharedTimeAgo } from "../../shared/formatters";

export const greetingFor = (date, name) => {
  const firstName = typeof name === "string" ? name.trim() : "";
  if (!firstName) return "Welcome back";
  const hour = date.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return `${greeting}, ${firstName}`;
};

export const activeApplicationCount = (byStatus = []) =>
  byStatus
    .filter((item) =>
      ["APPLIED", "INTERVIEWING", "OFFER_RECEIVED"].includes(item.status),
    )
    .reduce((total, item) => total + (Number(item.count) || 0), 0);

export const comingUp = (upcoming = [], overdue = [], limit = 6) =>
  [
    ...overdue.map((event) => ({ ...event, overdue: true })),
    ...upcoming.map((event) => ({ ...event, overdue: false })),
  ].slice(0, limit);

export const attentionSummary = (
  upcoming = [],
  overdue = [],
  now = new Date(),
) => {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const within48Hours = nowMs + 48 * 60 * 60 * 1000;
  return {
    overdue: overdue.length,
    soon: upcoming.filter((event) => {
      const eventAt = new Date(event.eventAt).getTime();
      return eventAt >= nowMs && eventAt <= within48Hours;
    }).length,
  };
};

export const onboardingSteps = ({
  applicationTotal = 0,
  resumeCount = 0,
  problemTotal = 0,
  eventCount = 0,
} = {}) => {
  const steps = [
    {
      key: "application",
      label: "Add your first application",
      href: "/applications?new=1",
      done: applicationTotal > 0,
    },
    {
      key: "resume",
      label: "Upload your resume",
      href: "/documents",
      done: resumeCount > 0,
    },
    {
      key: "problem",
      label: "Add a practice problem",
      href: "/problems",
      done: problemTotal > 0,
    },
    {
      key: "follow-up",
      label: "Schedule a follow-up",
      href: "/applications",
      done: eventCount > 0,
    },
  ];
  return { steps, done: steps.filter((step) => step.done).length };
};

export const formatEventTime = (instantString) => {
  const date = new Date(instantString);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
};

export const timeAgo = sharedTimeAgo;
