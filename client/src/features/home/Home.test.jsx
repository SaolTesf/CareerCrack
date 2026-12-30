// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { fakeApi, openApp, page, reply, signIn } from "../../test/flows";

const inHours = (hours) => new Date(Date.now() + hours * 3600000).toISOString();
const event = (id, title, hours) => ({
  id,
  applicationId: 5,
  companyName: "Acme",
  roleTitle: "Engineer",
  eventType: "INTERVIEW",
  title,
  eventAt: inHours(hours),
  completed: false,
});
const dashboard = (upcomingEvents = [], overdueEvents = []) => ({
  funnel: { total: 2, applied: 2, interviewed: 1, offers: 0 },
  byStatus: [{ status: "APPLIED", count: 2 }],
  upcomingEvents,
  overdueEvents,
  recentApplications: [],
});
const problem = (id, status) => ({
  id,
  status,
  title: `Problem ${id}`,
  tags: [],
  updatedAt: inHours(-1),
});
const routes = (more) => ({
  "GET /dashboard": dashboard(
    [event(1, "Phone screen", 24)],
    [event(2, "Thank-you note", -24)],
  ),
  "GET /problems": page([problem(1, "SOLVED"), problem(2, "TODO")]),
  "GET /documents": [],
  ...more,
});

beforeEach(() => signIn());

const checklist = () =>
  screen.queryByRole("heading", { name: "Getting started" });

it("shows the numbers, what needs attention and what is left to do", async () => {
  const api = fakeApi(routes());
  openApp("/home");

  expect(
    await screen.findByRole("heading", { name: "Getting started" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Upload your resume" }),
  ).toHaveAttribute("href", "/documents");
  expect(screen.getByRole("link", { name: "1 overdue" })).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "1 in the next 48 hours" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /1 of 2/ })).toHaveAttribute(
    "href",
    "/problems",
  );
  expect(
    screen.getByRole("link", { name: /Active applications/ }),
  ).toHaveTextContent("2");
  expect(api.sent("GET /documents")[0].query).toEqual({ type: "RESUME" });
});

it("takes a ticked-off event away at once and reads the dashboard again", async () => {
  let data = dashboard([event(1, "Phone screen", 24)]);
  const api = fakeApi(
    routes({
      "GET /dashboard": () => data,
      "PATCH /events/1/complete": () => {
        data = dashboard();
        return {};
      },
    }),
  );
  openApp("/home");

  userEvent.click(
    await screen.findByRole("checkbox", { name: "Mark Phone screen done" }),
  );

  expect(
    screen.queryByRole("checkbox", { name: "Mark Phone screen done" }),
  ).not.toBeInTheDocument();
  await waitFor(() => expect(api.sent("GET /dashboard")).toHaveLength(2));
  expect(api.sent("PATCH /events/1/complete")[0].query).toEqual({
    completed: "true",
  });
});

it("brings an event back and says why when it cannot be ticked off", async () => {
  fakeApi(
    routes({
      "PATCH /events/1/complete": reply(500, {
        message: "Could not save that",
      }),
    }),
  );
  openApp("/home");

  userEvent.click(
    await screen.findByRole("checkbox", { name: "Mark Phone screen done" }),
  );

  expect(await screen.findByText("Could not save that")).toBeInTheDocument();
  expect(
    screen.getByRole("checkbox", { name: "Mark Phone screen done" }),
  ).toBeInTheDocument();
});

it("tries only the part that failed again", async () => {
  let fails = true;
  const api = fakeApi(
    routes({
      "GET /documents": () =>
        fails ? reply(500, { message: "Down" }) : [{ id: 1 }],
    }),
  );
  openApp("/home");
  const alert = (
    await screen.findByText("Could not check for a resume: Down")
  ).closest("div");

  fails = false;
  userEvent.click(within(alert).getByRole("button", { name: "Try again" }));

  await waitFor(() =>
    expect(
      screen.queryByText("Could not check for a resume: Down"),
    ).not.toBeInTheDocument(),
  );
  expect(api.sent("GET /documents")).toHaveLength(2);
  expect(api.sent("GET /dashboard")).toHaveLength(1);
});

it("reads everything again on Refresh", async () => {
  const api = fakeApi(routes());
  openApp("/home");
  await screen.findByRole("heading", { name: "Getting started" });

  userEvent.click(screen.getByRole("button", { name: "Refresh Home data" }));

  await waitFor(() => expect(api.sent("GET /dashboard")).toHaveLength(2));
  expect(api.sent("GET /problems")).toHaveLength(2);
  expect(api.sent("GET /documents")).toHaveLength(2);
});

it("keeps the checklist dismissed for this account", async () => {
  fakeApi(routes());
  openApp("/home");
  await screen.findByRole("heading", { name: "Getting started" });

  userEvent.click(screen.getByRole("button", { name: "Dismiss" }));

  expect(checklist()).not.toBeInTheDocument();
  expect(localStorage.getItem("careercrack.onboardingDismissed.1")).toBe(
    "true",
  );
});
