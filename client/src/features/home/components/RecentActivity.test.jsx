// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import { RecentActivity } from "./RecentActivity";

afterEach(cleanup);

const problem = (id, title, updatedAt) => ({ id, title, updatedAt });

it("lists the five most recently changed problems, newest first", () => {
  render(
    <MemoryRouter>
      <RecentActivity
        dashboard={{}}
        dashboardStatus={{ state: "ready" }}
        problemsStatus={{ state: "ready" }}
        problems={[
          problem(1, "Third", "2026-11-20T10:00:00.5Z"),
          problem(2, "Sixth", "2026-11-17T10:00:00Z"),
          problem(3, "First", "2026-11-20T12:00:00Z"),
          problem(4, "Fourth", "2026-11-19T10:00:00Z"),
          problem(5, "Second", "2026-11-20T11:00:00.123456Z"),
          problem(6, "Fifth", "2026-11-18T10:00:00Z"),
        ]}
      />
    </MemoryRouter>,
  );

  expect(
    screen
      .getAllByRole("link", { name: /Difficulty not set/ })
      .map((link) => link.querySelector("strong").textContent),
  ).toEqual(["First", "Second", "Third", "Fourth", "Fifth"]);
});
