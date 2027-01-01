// @vitest-environment jsdom
// The sections of one application's page, beyond the flows in ApplicationDetail.test.jsx.
import "@testing-library/jest-dom/vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import {
  captureDownloads,
  download,
  fakeApi,
  openApp,
  page,
  reply,
  signIn,
} from "../../test/flows";

const resume = (id, version) => ({
  id,
  docType: "RESUME",
  name: "Backend resume",
  version,
  fileName: `resume-v${version}.pdf`,
});
const other = (id) => ({
  id,
  docType: "OTHER",
  name: `Extra ${id}`,
  version: 1,
  fileName: `extra-${id}.pdf`,
});
const recruiter = { id: 1, name: "Dana", contactRole: "Recruiter" };
const manager = { id: 2, name: "Lee", contactRole: "Manager" };
const interview = {
  id: 7,
  applicationId: 5,
  eventType: "INTERVIEW",
  title: "Phone screen",
  eventAt: "2026-12-10T15:00:00Z",
  completed: false,
};
const offer = {
  ...interview,
  id: 8,
  eventType: "OFFER_DEADLINE",
  title: "Offer deadline",
  eventAt: "2026-12-05T15:00:00Z",
};
const note = {
  id: 3,
  activityType: "NOTE",
  title: "Prepare questions",
  occurredAt: "2026-12-02T10:00:00Z",
  selfRating: 4,
  notes: "Ask about on-call",
};
const detail = {
  id: 5,
  companyId: 105,
  companyName: "Acme",
  roleTitle: "Backend Engineer",
  status: "APPLIED",
  salaryCurrency: "USD",
  salaryPeriod: "YEARLY",
  jobUrl: "javascript:alert(1)",
  company: { id: 105, name: "Acme" },
  contacts: [],
  documents: [resume(1, 1)],
  events: [interview, offer],
  statusHistory: [],
  updatedAt: "2026-12-01T10:00:00Z",
};
const routes = (more) => ({
  "GET /applications/5": detail,
  "GET /applications/5/history": [],
  ...more,
});

beforeEach(() => signIn());

const openSection = async (name) => {
  openApp("/applications/5");
  await userEvent.click(await screen.findByRole("button", { name }));
};
const confirmDelete = async (scope) => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await userEvent.click(scope.getByRole("button", { name: "Delete" }));
  await userEvent.click(scope.getByRole("button", { name: "Confirm?" }));
};

it("counts the events and links only a web address for the job", async () => {
  fakeApi(routes());
  openApp("/applications/5");

  expect(
    await screen.findByRole("button", { name: "Events (2)" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Job link").nextElementSibling).toHaveTextContent(
    "—",
  );
});

it("shows the stage history with the newest change first", async () => {
  fakeApi(
    routes({
      "GET /applications/5/history": [
        {
          id: 1,
          fromStatus: null,
          toStatus: "BOOKMARKED",
          changedAt: "2026-11-01T10:00:00Z",
        },
        {
          id: 2,
          fromStatus: "BOOKMARKED",
          toStatus: "APPLIED",
          changedAt: "2026-11-02T10:00:00Z",
        },
      ],
    }),
  );
  await openSection("Timeline");

  expect(
    screen.getAllByText(/→|Created as/).map((item) => item.textContent),
  ).toEqual(["Bookmarked → Applied", "Created as Bookmarked"]);
});

it("lists the events by time, and adds one", async () => {
  const api = fakeApi(
    routes({
      "GET /applications/5/events": [interview, offer],
      "POST /applications/5/events": reply(201, interview),
    }),
  );
  await openSection("Events (2)");
  await screen.findByText("Phone screen");
  expect(
    [...document.querySelectorAll(".ap-event-content strong")].map(
      (item) => item.textContent,
    ),
  ).toEqual(["Offer deadline", "Phone screen"]);

  await userEvent.click(screen.getByRole("button", { name: "Add event" }));
  const form = within(screen.getByRole("dialog", { name: "Add event" }));
  await userEvent.type(form.getByRole("textbox", { name: "Title" }), "Onsite");
  fireEvent.change(form.getByLabelText("Date and time"), {
    target: { value: "2026-12-20T10:30" },
  });
  await userEvent.click(form.getByRole("button", { name: "Save event" }));

  await waitFor(() =>
    expect(api.sent("GET /applications/5/events")).toHaveLength(2),
  );
  expect(api.sent("POST /applications/5/events")[0].body).toMatchObject({
    title: "Onsite",
    eventType: "OTHER",
    eventAt: new Date("2026-12-20T10:30").toISOString(),
    remindAt: null,
    completed: false,
  });
});

it("ticks an event off at once, back again when refused, and deletes it", async () => {
  const api = fakeApi(
    routes({
      "GET /applications/5/events": [interview],
      "PATCH /events/7/complete": reply(500, {
        message: "Could not save that",
      }),
      "DELETE /applications/5/events/7": reply(204),
    }),
  );
  await openSection("Events (2)");
  const done = await screen.findByRole("checkbox", { name: "Done" });

  await userEvent.click(done);
  expect(await screen.findByText("Could not save that")).toBeInTheDocument();
  expect(done).not.toBeChecked();
  expect(api.sent("PATCH /events/7/complete")[0].query).toEqual({
    completed: "true",
  });

  await confirmDelete(
    within(screen.getByText("Phone screen").closest("article")),
  );
  await waitFor(() =>
    expect(api.sent("GET /applications/5/events")).toHaveLength(2),
  );
  expect(api.sent("DELETE /applications/5/events/7")).toHaveLength(1);
});

it("adds a note linked to an event", async () => {
  const api = fakeApi(
    routes({
      "GET /applications/5/activities": page([note]),
      "GET /applications/5/events": [interview],
      "POST /applications/5/activities": reply(201, note),
    }),
  );
  await openSection("Notes");
  expect(await screen.findByText("Prepare questions")).toBeInTheDocument();
  expect(screen.getByLabelText("4 out of 5")).toBeInTheDocument();
  expect(api.sent("GET /applications/5/activities")[0].query).toEqual({
    page: "0",
    size: "10",
    sortBy: "occurredAt",
    ascending: "false",
  });

  await userEvent.click(screen.getByRole("button", { name: "Add note" }));
  const form = within(screen.getByRole("dialog", { name: "Add note" }));
  await userEvent.type(form.getByRole("textbox", { name: "Title" }), "Debrief");
  await userEvent.selectOptions(
    form.getByRole("combobox", { name: /^Scheduled event/ }),
    "7",
  );
  await userEvent.selectOptions(
    form.getByRole("combobox", { name: /^Self-rating/ }),
    "3",
  );
  await userEvent.click(form.getByRole("button", { name: "Save note" }));

  await waitFor(() =>
    expect(api.sent("GET /applications/5/activities")).toHaveLength(2),
  );
  expect(api.sent("POST /applications/5/activities")[0].body).toMatchObject({
    activityType: "NOTE",
    title: "Debrief",
    eventId: 7,
    selfRating: 3,
    notes: null,
  });
});

it("edits and deletes a note, and turns the pages", async () => {
  const api = fakeApi(
    routes({
      "GET /applications/5/activities": {
        content: [note],
        number: 0,
        size: 10,
        totalElements: 12,
        totalPages: 2,
        first: true,
        last: false,
      },
      "GET /applications/5/events": [],
      "PUT /applications/5/activities/3": note,
      "DELETE /applications/5/activities/3": reply(204),
    }),
  );
  await openSection("Notes");
  await screen.findByText("Prepare questions");

  await userEvent.click(
    within(screen.getByRole("article")).getByRole("button", { name: "Edit" }),
  );
  const form = within(screen.getByRole("dialog", { name: "Edit note" }));
  expect(form.getByRole("textbox", { name: "Title" })).toHaveValue(
    "Prepare questions",
  );
  await userEvent.click(form.getByRole("button", { name: "Save note" }));
  await waitFor(() =>
    expect(api.sent("GET /applications/5/activities")).toHaveLength(2),
  );

  await screen.findByText("Prepare questions");
  await confirmDelete(within(screen.getByRole("article")));
  await waitFor(() =>
    expect(api.sent("GET /applications/5/activities")).toHaveLength(3),
  );
  await screen.findByText("Prepare questions");
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() =>
    expect(api.sent("GET /applications/5/activities").at(-1).query.page).toBe(
      "1",
    ),
  );
});

it("replaces the attached resume, removes and downloads documents", async () => {
  const saved = captureDownloads();
  let current = detail;
  const api = fakeApi(
    routes({
      "GET /applications/5": () => current,
      "GET /documents": [resume(1, 1), resume(2, 2), other(3)],
      "PUT /applications/5/documents": ({ body }) => {
        current = {
          ...detail,
          documents: body.documentIds.map((id) =>
            id === 3 ? other(3) : resume(id, id),
          ),
        };
        return current;
      },
      "GET /documents/1/download": download("resume-v1.pdf"),
    }),
  );
  await openSection("Documents");

  await userEvent.click(screen.getByRole("button", { name: "Download" }));
  await waitFor(() => expect(saved).toEqual(["resume-v1.pdf"]));

  await userEvent.click(
    screen.getByRole("button", { name: "Attach documents" }),
  );
  await userEvent.selectOptions(
    await screen.findByRole("combobox", { name: /^Resume/ }),
    "2",
  );
  expect(await screen.findByText("resume-v2.pdf")).toBeInTheDocument();
  expect(api.sent("PUT /applications/5/documents")[0].body).toEqual({
    documentIds: [2],
  });

  await userEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(await screen.findByText("No documents attached")).toBeInTheDocument();
});

it("refuses a twenty-first document without sending it", async () => {
  const attached = Array.from({ length: 20 }, (_, i) => other(i + 1));
  fakeApi(
    routes({
      "GET /applications/5": { ...detail, documents: attached },
      "GET /documents": [...attached, other(21)],
    }),
  );
  await openSection("Documents");
  await userEvent.click(
    screen.getByRole("button", { name: "Attach documents" }),
  );

  const option = await screen.findByText("Extra 21 v1");
  await userEvent.click(within(option).getByRole("checkbox"));

  expect(
    await screen.findByText(
      "An application can have at most 20 documents attached.",
    ),
  ).toBeInTheDocument();
});

it("links a contact of the company and any other, and unlinks them", async () => {
  let current = detail;
  const api = fakeApi(
    routes({
      "GET /applications/5": () => current,
      "GET /companies/105/contacts": [recruiter],
      "GET /contacts": ({ query }) => ({
        content: query.page === "0" ? [recruiter] : [manager],
        last: query.page !== "0",
        totalPages: 2,
      }),
      "PUT /applications/5/contacts": ({ body }) => {
        current = {
          ...detail,
          contacts: body.contactIds.map((id) =>
            id === 1 ? recruiter : manager,
          ),
        };
        return current;
      },
    }),
  );
  await openSection("Contacts");

  await userEvent.click(await screen.findByRole("checkbox", { name: /^Dana/ }));
  await waitFor(() =>
    expect(api.sent("PUT /applications/5/contacts")[0].body).toEqual({
      contactIds: [1],
    }),
  );
  await screen.findByRole("button", { name: "Unlink" });

  await userEvent.click(
    screen.getByRole("checkbox", { name: "Show all contacts" }),
  );
  await userEvent.click(await screen.findByRole("checkbox", { name: /^Lee/ }));
  await waitFor(() =>
    expect(api.sent("PUT /applications/5/contacts")[1].body).toEqual({
      contactIds: [1, 2],
    }),
  );
  expect(api.sent("GET /contacts").map((r) => r.query.page)).toEqual([
    "0",
    "1",
  ]);

  await waitFor(() =>
    expect(screen.getAllByRole("button", { name: "Unlink" })).toHaveLength(2),
  );
  await userEvent.click(screen.getAllByRole("button", { name: "Unlink" })[0]);
  await waitFor(() =>
    expect(api.sent("PUT /applications/5/contacts")[2].body).toEqual({
      contactIds: [2],
    }),
  );
});

it.each([
  ["deleted", 204],
  ["gone already", 404],
])("returns to the list once the application is %s", async (_, status) => {
  fakeApi(
    routes({
      "DELETE /applications/5": reply(status),
      "GET /applications/board": [],
    }),
  );
  openApp("/applications/5");
  await screen.findByRole("heading", { name: "Backend Engineer" });

  await confirmDelete(screen);

  await waitFor(() => expect(window.location.pathname).toBe("/applications"));
});

it.each([
  [404, "Application not found"],
  [500, "Down"],
])("says why the application cannot be shown (%i)", async (status, shown) => {
  fakeApi(
    routes({ "GET /applications/5": reply(status, { message: "Down" }) }),
  );
  openApp("/applications/5");

  expect(await screen.findByText(shown)).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Back to applications" }),
  ).toBeInTheDocument();
});
