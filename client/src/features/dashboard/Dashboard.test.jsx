// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { fakeApi, held, openApp, reply, signIn } from "../../test/flows";

const event = (id, title) => ({
  id,
  title,
  applicationId: 5,
  companyName: "Acme",
  roleTitle: "Engineer",
  eventAt: "2026-12-30T15:00:00Z",
  completed: false,
});

const dashboard = (upcomingEvents = [], overdueEvents = []) => ({
  funnel: { total: 1, applied: 1, interviewed: 0, offers: 0 },
  byStatus: [],
  appliedPerWeek: [],
  recentApplications: [],
  upcomingEvents,
  overdueEvents,
});

const UPCOMING = "Upcoming · next 14 days";

// looked up again every time, as the page may draw its lists anew
const list = (title) =>
  within(screen.getByRole("heading", { name: title }).closest("section"));

beforeEach(() => signIn());

it("lists upcoming and overdue events with a link to the application", async () => {
  fakeApi({ "GET /dashboard": dashboard([event(7, "Phone screen")]) });
  openApp("/dashboard");

  expect(
    await screen.findByRole("link", { name: "Phone screen" }),
  ).toHaveAttribute("href", "/applications/5");
  expect(list(UPCOMING).getByText("Acme · Engineer")).toBeInTheDocument();
  expect(list("Overdue").getByText("Nothing overdue")).toBeInTheDocument();
});

it("takes a ticked-off event off its list at once, then reloads", async () => {
  const saved = held();
  let data = dashboard([event(7, "Phone screen"), event(8, "Onsite")]);
  const api = fakeApi({
    "GET /dashboard": () => data,
    "PATCH /events/7/complete": () => saved.promise,
  });
  openApp("/dashboard");
  await screen.findByText("Phone screen");

  await userEvent.click(list(UPCOMING).getAllByRole("checkbox")[0]);

  expect(list(UPCOMING).queryByText("Phone screen")).not.toBeInTheDocument();
  expect(list(UPCOMING).getByText("Onsite")).toBeInTheDocument();
  expect(api.sent("PATCH /events/7/complete")[0].query).toEqual({
    completed: "true",
  });

  data = dashboard([event(8, "Onsite")]);
  saved.release({});
  await waitFor(() => expect(api.sent("GET /dashboard")).toHaveLength(2));
});

it("puts a ticked-off event back when the server refuses", async () => {
  fakeApi({
    "GET /dashboard": dashboard([], [event(3, "Send thank-you note")]),
    "PATCH /events/3/complete": reply(500, { message: "Could not save that" }),
  });
  openApp("/dashboard");
  await screen.findByText("Send thank-you note");

  await userEvent.click(list("Overdue").getByRole("checkbox"));

  expect(await screen.findByText("Could not save that")).toBeInTheDocument();
  expect(list("Overdue").getByText("Send thank-you note")).toBeInTheDocument();
  expect(list("Overdue").getByRole("checkbox")).not.toBeChecked();
});
