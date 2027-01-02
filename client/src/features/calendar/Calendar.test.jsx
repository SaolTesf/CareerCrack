// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { fakeApi, held, openApp, reply, signIn } from "../../test/flows";

// today at the given hour, so that it is in the month shown first
const at = (hour, minute = 0) => {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};
const interview = {
  id: 7,
  applicationId: 5,
  roleTitle: "Engineer",
  companyName: "Acme",
  eventType: "INTERVIEW",
  title: "Phone screen",
  eventAt: at(12),
  location: "https://meet.example/abc",
  remindAt: null,
  completed: false,
  notes: "Ask about the team",
};
const monthName = (offset = 0) => {
  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth() + offset,
    1,
  ).toLocaleDateString(undefined, { month: "long", year: "numeric" });
};
const grid = () => within(document.querySelector(".ev-grid"));
const popover = () =>
  within(screen.getByRole("dialog", { name: "Phone screen" }));
const open = async () => {
  await screen.findByRole("heading", { name: "Agenda" });
  await userEvent.click(grid().getByRole("button", { name: /Phone screen/ }));
};

beforeEach(() => signIn());

it("shows the month's events in the grid and in the agenda", async () => {
  const api = fakeApi({ "GET /events": [interview] });
  openApp("/calendar");

  expect(await screen.findByText("1 events")).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 2, name: monthName() }),
  ).toBeInTheDocument();
  expect(
    grid().getByRole("button", { name: /Phone screen/ }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Acme — Engineer" })).toHaveAttribute(
    "href",
    "/applications/5",
  );
  // whole weeks, Sunday to Saturday
  const { from, to, includeCompleted } = api.sent("GET /events")[0].query;
  expect(new Date(from).getDay()).toBe(0);
  expect(new Date(to).getDay()).toBe(6);
  expect(includeCompleted).toBe("true");
});

it("asks for the month moved to, with or without completed events", async () => {
  const api = fakeApi({ "GET /events": [] });
  openApp("/calendar");
  await screen.findByText("No events in this month");

  await userEvent.click(
    screen.getByRole("checkbox", { name: "Show completed" }),
  );
  await waitFor(() => expect(api.sent("GET /events")).toHaveLength(2));
  expect(api.sent("GET /events")[1].query.includeCompleted).toBe("false");

  await userEvent.click(screen.getByRole("button", { name: "›" }));
  expect(
    screen.getByRole("heading", { level: 2, name: monthName(1) }),
  ).toBeInTheDocument();
  await waitFor(() => expect(api.sent("GET /events")).toHaveLength(3));
  expect(api.sent("GET /events")[2].query.from).not.toBe(
    api.sent("GET /events")[1].query.from,
  );

  await userEvent.click(screen.getByRole("button", { name: "‹" }));
  await userEvent.click(screen.getByRole("button", { name: "‹" }));
  expect(
    screen.getByRole("heading", { level: 2, name: monthName(-1) }),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Today" }));
  expect(
    screen.getByRole("heading", { level: 2, name: monthName() }),
  ).toBeInTheDocument();
});

it("ticks an event off at once", async () => {
  const answer = held();
  const api = fakeApi({
    "GET /events": [interview],
    "PATCH /events/7/complete": () => answer.promise,
  });
  openApp("/calendar");
  await open();

  await userEvent.click(popover().getByRole("checkbox", { name: "Done" }));
  expect(popover().getByRole("checkbox", { name: "Done" })).toBeChecked();
  expect(api.sent("PATCH /events/7/complete")[0].query).toEqual({
    completed: "true",
  });

  answer.release({ ...interview, completed: true, title: "Phone screen" });
  await waitFor(() =>
    expect(popover().getByRole("checkbox", { name: "Done" })).toBeChecked(),
  );
  // the saved answer is enough: the month is not asked for again
  expect(api.sent("GET /events")).toHaveLength(1);
});

it("puts the tick back and says why when the server refuses it", async () => {
  fakeApi({
    "GET /events": [interview],
    "PATCH /events/7/complete": reply(500, { message: "Could not save that" }),
  });
  openApp("/calendar");
  await open();

  await userEvent.click(popover().getByRole("checkbox", { name: "Done" }));

  expect(await screen.findByText("Could not save that")).toBeInTheDocument();
  expect(popover().getByRole("checkbox", { name: "Done" })).not.toBeChecked();
});

it("saves an edited event with the reminder that was chosen", async () => {
  const api = fakeApi({
    "GET /events": [interview],
    "PUT /applications/5/events/7": ({ body }) => ({ ...interview, ...body }),
  });
  openApp("/calendar");
  await open();
  await userEvent.click(popover().getByRole("button", { name: "Edit" }));
  const form = within(screen.getByRole("dialog", { name: "Edit event" }));

  await userEvent.selectOptions(
    form.getByRole("combobox", { name: /^Reminder/ }),
    "60",
  );
  await userEvent.click(form.getByRole("button", { name: "Save event" }));

  await waitFor(() => expect(api.sent("GET /events")).toHaveLength(2));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(api.sent("PUT /applications/5/events/7")[0].body).toEqual({
    eventType: "INTERVIEW",
    title: "Phone screen",
    eventAt: interview.eventAt,
    location: "https://meet.example/abc",
    remindAt: new Date(
      new Date(interview.eventAt).getTime() - 3600000,
    ).toISOString(),
    completed: false,
    notes: "Ask about the team",
  });
});

it("says next to the field why an edit was refused", async () => {
  fakeApi({
    "GET /events": [interview],
    "PUT /applications/5/events/7": reply(400, {
      message: "Invalid",
      fieldErrors: { title: "Too long" },
    }),
  });
  openApp("/calendar");
  await open();
  await userEvent.click(popover().getByRole("button", { name: "Edit" }));

  await userEvent.click(screen.getByRole("button", { name: "Save event" }));

  expect(await screen.findByText("Too long")).toBeInTheDocument();
  expect(
    screen.getByRole("dialog", { name: "Edit event" }),
  ).toBeInTheDocument();
});

it("deletes an event after asking twice", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  let events = [interview];
  const api = fakeApi({
    "GET /events": () => events,
    "DELETE /applications/5/events/7": () => {
      events = [];
      return reply(204);
    },
  });
  openApp("/calendar");
  await open();

  await userEvent.click(popover().getByRole("button", { name: "Delete" }));
  await userEvent.click(popover().getByRole("button", { name: "Confirm?" }));

  expect(
    await screen.findByText("No events in this month"),
  ).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(api.sent("DELETE /applications/5/events/7")).toHaveLength(1);
});

it.each([
  ["a web address", "https://meet.example/abc", true],
  ["anything else", "javascript:alert(1)", false],
])(
  "links the meeting place only when it is %s",
  async (_, location, linked) => {
    fakeApi({ "GET /events": [{ ...interview, location }] });
    openApp("/calendar");
    await open();

    expect(popover().getByText(location)).toBeInTheDocument();
    expect(popover().queryByRole("link", { name: location }) !== null).toBe(
      linked,
    );
  },
);

it("shows four events of a day and counts the rest", async () => {
  fakeApi({
    "GET /events": [1, 2, 3, 4, 5].map((id) => ({
      ...interview,
      id,
      title: `Call ${id}`,
    })),
  });
  openApp("/calendar");

  expect(await screen.findByText("+1 more")).toBeInTheDocument();
  expect(grid().getAllByRole("button")).toHaveLength(4);
});

it("says when the month cannot be loaded", async () => {
  fakeApi({ "GET /events": reply(500, { message: "Down" }) });
  openApp("/calendar");

  expect(await screen.findByText("Down")).toBeInTheDocument();
});
