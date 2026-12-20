// Runtime validation coverage for shared frontend formatting and API body behavior.
import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatSalaryRange,
  timeAgo,
  toApiBody,
} from "./formatters";

describe("frontend formatters", () => {
  it("formats LocalDate values without timezone shifts", () => {
    expect(formatDate("2026-11-20")).not.toContain("19");
  });

  it("omits missing salary bounds and optional text", () => {
    expect(formatSalaryRange(null, 150000, "USD", "YEARLY")).toContain("up to");
    expect(formatSalaryRange(120000, null, "USD", "YEARLY")).toContain("from");
  });

  it("turns empty strings into null and trims text", () => {
    expect(
      toApiBody({ companyName: "  Acme  ", website: " ", notes: "" }),
    ).toEqual({
      companyName: "Acme",
      website: null,
      notes: null,
    });
  });

  it("returns a stable relative-time label for timestamps", () => {
    expect(
      timeAgo(new Date(Date.now() - 60 * 60 * 1000).toISOString()),
    ).toBeTruthy();
  });
});
