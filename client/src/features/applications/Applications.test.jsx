// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import {
  fakeApi,
  held,
  openApp,
  page,
  reply,
  signIn,
  wait,
} from "../../test/flows";

const STAGES = [
  "BOOKMARKED",
  "APPLIED",
  "INTERVIEWING",
  "OFFER_RECEIVED",
  "REJECTED",
  "WITHDRAWN",
];

const application = (id, roleTitle, companyName, status) => ({
  id,
  roleTitle,
  companyName,
  companyId: 100 + id,
  status,
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: "USD",
  salaryPeriod: "YEARLY",
  location: null,
  workMode: null,
  appliedDate: null,
  source: null,
  updatedAt: "2026-12-01T10:00:00Z",
});
const column = (status, applications) => ({
  status,
  count: applications.length,
  applications,
});
const board = (...applications) =>
  STAGES.map((status) =>
    column(
      status,
      applications.filter((item) => item.status === status),
    ),
  );

const backend = application(1, "Backend Engineer", "Acme", "APPLIED");
const data = application(2, "Data Engineer", "Globex", "INTERVIEWING");

const stage = (label) =>
  screen
    .getByRole("heading", { level: 2, name: new RegExp(`^${label}`) })
    .closest(".ap-column");
const move = (roleTitle, status) =>
  userEvent.selectOptions(
    screen.getByRole("combobox", { name: `Move ${roleTitle}` }),
    status,
  );
const dialog = (name) => within(screen.getByRole("dialog", { name }));
const listQuery = (api) => api.sent("GET /applications").at(-1).query;

// waits out the search box's delay, so that nothing is still on its way
const openBoard = async () => {
  openApp("/applications");
  await wait(350);
  await screen.findByRole("heading", { level: 2, name: /^Applied/ });
};
const openTable = async () => {
  await openBoard();
  await userEvent.click(screen.getByRole("button", { name: "Table" }));
};

beforeEach(() => signIn());

it("shows each application in its stage", async () => {
  fakeApi({ "GET /applications/board": board(backend, data) });
  await openBoard();

  const applied = within(stage("Applied"));
  expect(applied.getByText("Backend Engineer")).toBeInTheDocument();
  expect(applied.getByText("Acme")).toBeInTheDocument();
  expect(
    within(stage("Interviewing")).getByText("Data Engineer"),
  ).toBeInTheDocument();
  expect(
    within(stage("Bookmarked")).getByRole("button", {
      name: "Add the first one",
    }),
  ).toBeInTheDocument();
});

it("moves a card at once and then shows what the server saved", async () => {
  const answer = held();
  const api = fakeApi({
    "GET /applications/board": board(backend, data),
    "PATCH /applications/1/status": () => answer.promise,
  });
  await openBoard();

  await move("Backend Engineer", "INTERVIEWING");

  // the answer is held back, so the card has moved before the server replied
  expect(
    await within(stage("Interviewing")).findByText("Backend Engineer"),
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(api.sent("PATCH /applications/1/status")).toHaveLength(1),
  );
  expect(api.sent("PATCH /applications/1/status")[0].body).toEqual({
    status: "INTERVIEWING",
  });
  answer.release(
    column("INTERVIEWING", [
      data,
      { ...backend, status: "INTERVIEWING", location: "Remote" },
    ]),
  );
  expect(
    await within(stage("Interviewing")).findByText("Remote"),
  ).toBeInTheDocument();
});

it("puts the card back and says why when a move is refused", async () => {
  fakeApi({
    "GET /applications/board": board(backend, data),
    "PATCH /applications/1/status": reply(500, {
      message: "Could not move that",
    }),
  });
  await openBoard();

  await move("Backend Engineer", "INTERVIEWING");

  expect(await screen.findByText("Could not move that")).toBeInTheDocument();
  expect(
    within(stage("Applied")).getByText("Backend Engineer"),
  ).toBeInTheDocument();
  expect(
    within(stage("Interviewing")).queryByText("Backend Engineer"),
  ).not.toBeInTheDocument();
});

it("saves the new place of a card dragged onto another", async () => {
  const api = fakeApi({
    "GET /applications/board": board(backend, data),
    "PATCH /applications/1/status": column("INTERVIEWING", [
      { ...backend, status: "INTERVIEWING" },
      data,
    ]),
  });
  await openBoard();
  const carried = {};
  const dataTransfer = {
    setData: (type, value) => {
      carried[type] = value;
    },
    getData: (type) => carried[type],
  };

  fireEvent.dragStart(screen.getByText("Backend Engineer").closest("article"), {
    dataTransfer,
  });
  fireEvent.drop(screen.getByText("Data Engineer").closest("article"), {
    dataTransfer,
  });

  await waitFor(() =>
    expect(api.sent("PATCH /applications/1/status")).toHaveLength(1),
  );
  expect(api.sent("PATCH /applications/1/status")[0].body).toEqual({
    status: "INTERVIEWING",
    sortOrder: 0,
  });
  expect(
    await within(stage("Interviewing")).findByText("Backend Engineer"),
  ).toBeInTheDocument();
});

it("lists applications in the table and asks the server to search, filter and sort", async () => {
  const api = fakeApi({
    "GET /applications/board": board(),
    "GET /applications": page([backend]),
  });
  await openTable();

  expect(
    await screen.findByRole("cell", { name: "Backend Engineer" }),
  ).toBeInTheDocument();
  expect(listQuery(api)).toEqual({
    sortBy: "updatedAt",
    ascending: "false",
    page: "0",
    size: "20",
  });

  await userEvent.click(screen.getByRole("columnheader", { name: /^Company/ }));
  await waitFor(() =>
    expect(listQuery(api)).toMatchObject({
      sortBy: "company.name",
      ascending: "true",
    }),
  );
  await userEvent.selectOptions(
    screen.getByDisplayValue("All stages"),
    "APPLIED",
  );
  await waitFor(() =>
    expect(listQuery(api)).toMatchObject({ status: "APPLIED" }),
  );
  await userEvent.type(
    screen.getByPlaceholderText("Search role, company or location"),
    "back",
  );
  await waitFor(() => expect(listQuery(api)).toMatchObject({ search: "back" }));
});

it("never lets a slow, older answer replace a newer one in the list", async () => {
  const slow = held();
  fakeApi({
    "GET /applications/board": board(),
    "GET /applications": ({ query }) =>
      query.status === "APPLIED"
        ? slow.promise
        : page(query.status === "INTERVIEWING" ? [data] : []),
  });
  await openTable();
  const filter = screen.getByDisplayValue("All stages");

  await userEvent.selectOptions(filter, "APPLIED");
  await userEvent.selectOptions(filter, "INTERVIEWING");
  await screen.findByRole("cell", { name: "Data Engineer" });
  slow.release(page([backend]));
  await wait(50);

  expect(
    screen.getByRole("cell", { name: "Data Engineer" }),
  ).toBeInTheDocument();
});

it("creates an application from the form and opens it", async () => {
  const created = {
    ...application(5, "Platform Engineer", "Acme", "APPLIED"),
    companyId: 9,
  };
  const api = fakeApi({
    "GET /applications/board": board(),
    "GET /companies/search": [{ id: 9, name: "Acme", industry: "Software" }],
    "POST /applications": reply(201, created),
    "GET /applications/5": created,
    "GET /applications/5/history": [],
  });
  await openBoard();
  await userEvent.click(
    screen.getByRole("button", { name: "Add application" }),
  );
  const form = dialog("Add application");

  await userEvent.type(
    form.getByPlaceholderText("Search or type a company"),
    "Ac",
  );
  await userEvent.click(await form.findByRole("button", { name: /^Acme/ }));
  await userEvent.type(
    form.getByRole("textbox", { name: "Role title" }),
    "Platform Engineer",
  );
  await userEvent.selectOptions(
    form.getByRole("combobox", { name: /^Stage/ }),
    "APPLIED",
  );
  await userEvent.click(form.getByRole("button", { name: "Save application" }));

  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Platform Engineer",
    }),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/applications/5");
  expect(api.sent("POST /applications")[0].body).toMatchObject({
    companyId: 9,
    companyName: "Acme",
    roleTitle: "Platform Engineer",
    status: "APPLIED",
  });
});

it("keeps the form open and shows the server's field errors", async () => {
  fakeApi({
    "GET /applications/board": board(),
    "GET /companies/search": [],
    "POST /applications": reply(400, {
      message: "Validation failed",
      fieldErrors: { roleTitle: "That role title is too long" },
    }),
  });
  await openBoard();
  await userEvent.click(
    screen.getByRole("button", { name: "Add application" }),
  );
  const form = dialog("Add application");

  await userEvent.type(
    form.getByPlaceholderText("Search or type a company"),
    "Initech",
  );
  await userEvent.type(
    form.getByRole("textbox", { name: "Role title" }),
    "Engineer",
  );
  await userEvent.click(form.getByRole("button", { name: "Save application" }));

  expect(
    await form.findByText("That role title is too long"),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/applications");
});

it("saves a company that was typed over the one picked before", async () => {
  const created = application(7, "Data Analyst", "Beta Inc", "APPLIED");
  const api = fakeApi({
    "GET /applications/board": board(),
    "GET /companies/search": [{ id: 9, name: "Alpha Corp" }],
    "POST /applications": reply(201, created),
    "GET /applications/7": created,
    "GET /applications/7/history": [],
  });
  await openBoard();
  await userEvent.click(
    screen.getByRole("button", { name: "Add Applied application" }),
  );
  const form = dialog("Quick add — Applied");
  const company = form.getByPlaceholderText("Search or type a company");
  await userEvent.type(company, "Al");
  await userEvent.click(
    await form.findByRole("button", { name: /^Alpha Corp/ }),
  );

  // the whole name is selected and another typed over it
  await userEvent.type(company, "Beta Inc", {
    initialSelectionStart: 0,
    initialSelectionEnd: company.value.length,
  });
  expect(company).toHaveValue("Beta Inc");
  await userEvent.type(
    form.getByRole("textbox", { name: "Role title" }),
    "Data Analyst",
  );
  await userEvent.click(form.getByRole("button", { name: "Create" }));

  await waitFor(() => expect(api.sent("POST /applications")).toHaveLength(1));
  expect(api.sent("POST /applications")[0].body).toMatchObject({
    companyId: null,
    companyName: "Beta Inc",
  });
});

it("opens in the view from the settings, whatever was switched to last time", async () => {
  fakeApi({
    "GET /applications/board": board(backend),
    "GET /applications": page([]),
    "GET /documents": [],
  });
  await openBoard();
  await userEvent.click(screen.getByRole("button", { name: "Table" }));
  await screen.findByText("No applications found");

  await userEvent.click(screen.getByRole("link", { name: "Documents" }));
  await userEvent.click(screen.getByRole("link", { name: "Applications" }));

  expect(
    await screen.findByRole("heading", { level: 2, name: /^Applied/ }),
  ).toBeInTheDocument();
});

it("adds an application straight into a stage", async () => {
  const created = application(6, "Data Analyst", "Initech", "INTERVIEWING");
  const api = fakeApi({
    "GET /applications/board": board(),
    "GET /companies/search": [],
    "POST /applications": reply(201, created),
    "GET /applications/6": created,
    "GET /applications/6/history": [],
  });
  await openBoard();

  await userEvent.click(
    screen.getByRole("button", { name: "Add Interviewing application" }),
  );
  const form = dialog("Quick add — Interviewing");
  await userEvent.type(
    form.getByPlaceholderText("Search or type a company"),
    "Initech",
  );
  await userEvent.type(
    form.getByRole("textbox", { name: "Role title" }),
    "Data Analyst",
  );
  await userEvent.click(form.getByRole("button", { name: "Create" }));

  await waitFor(() => expect(window.location.pathname).toBe("/applications/6"));
  expect(api.sent("POST /applications")[0].body).toMatchObject({
    companyName: "Initech",
    roleTitle: "Data Analyst",
    status: "INTERVIEWING",
  });
});
