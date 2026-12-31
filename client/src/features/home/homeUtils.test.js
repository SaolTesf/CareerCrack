import { describe, expect, it } from "vitest";
import {
  activeApplicationCount,
  attentionSummary,
  comingUp,
  formatEventTime,
  greetingFor,
  onboardingSteps,
  timeAgo,
} from "./homeUtils";

describe("Home helpers", () => {
  it.each([
    [5, "Good morning, Alex"],
    [11, "Good morning, Alex"],
    [12, "Good afternoon, Alex"],
    [17, "Good afternoon, Alex"],
    [18, "Good evening, Alex"],
    [23, "Good evening, Alex"],
  ])("greets at hour %i", (hour, expected) => {
    expect(greetingFor(new Date(2026, 10, 20, hour), "Alex")).toBe(expected);
  });

  it("uses the supplied name or the welcome-back fallback", () => {
    const date = new Date(2026, 10, 20, 10);
    expect(greetingFor(date, "Taylor")).toBe("Good morning, Taylor");
    expect(greetingFor(date, "")).toBe("Welcome back");
    expect(greetingFor(date, null)).toBe("Welcome back");
  });

  it("sums the active application stages and tolerates missing stages", () => {
    expect(
      activeApplicationCount([
        { status: "APPLIED", count: 2 },
        { status: "INTERVIEWING", count: 3 },
        { status: "OFFER_RECEIVED", count: 1 },
        { status: "REJECTED", count: 7 },
      ]),
    ).toBe(6);
    expect(activeApplicationCount([{ status: "APPLIED", count: 2 }])).toBe(2);
    expect(activeApplicationCount([])).toBe(0);
    expect(activeApplicationCount()).toBe(0);
  });

  it("puts overdue events first and respects the result limit", () => {
    const rows = comingUp(
      [{ id: "soon" }, { id: "later" }],
      [{ id: "old" }, { id: "older" }],
      3,
    );
    expect(rows).toEqual([
      { id: "old", overdue: true },
      { id: "older", overdue: true },
      { id: "soon", overdue: false },
    ]);
  });

  it("counts events exactly 48 hours away but not just beyond", () => {
    const now = new Date("2026-11-20T12:00:00Z");
    const result = attentionSummary(
      [
        { eventAt: "2026-11-22T12:00:00Z" },
        { eventAt: "2026-11-22T12:00:01Z" },
        { eventAt: "2026-11-20T11:59:59Z" },
      ],
      [{ id: 1 }, { id: 2 }],
      now,
    );
    expect(result).toEqual({ overdue: 2, soon: 1 });
  });

  it("calculates onboarding completion for empty, partial and full progress", () => {
    expect(onboardingSteps().done).toBe(0);
    const partial = onboardingSteps({
      applicationTotal: 1,
      resumeCount: 0,
      problemTotal: 1,
      eventCount: 0,
    });
    expect(partial.done).toBe(2);
    expect(partial.steps.map((step) => step.done)).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect(
      onboardingSteps({
        applicationTotal: 1,
        resumeCount: 1,
        problemTotal: 1,
        eventCount: 1,
      }).done,
    ).toBe(4);
  });

  it("formats server timestamps as UTC relative time", () => {
    const now = new Date("2026-11-20T12:00:00Z");
    expect(timeAgo("2026-11-20T12:00:00", now)).toBe("just now");
    expect(timeAgo("2026-11-20T11:55:00", now)).toBe("5 minutes ago");
    expect(timeAgo("2026-11-20T09:00:00", now)).toBe("3 hours ago");
    expect(timeAgo("2026-11-18T12:00:00", now)).toBe("2 days ago");
  });

  it("does not throw when formatting an invalid event instant", () => {
    expect(() => formatEventTime("not a date")).not.toThrow();
    expect(formatEventTime("not a date")).toBe("—");
  });
});
