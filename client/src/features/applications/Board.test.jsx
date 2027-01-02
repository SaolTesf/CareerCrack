// @vitest-environment jsdom
// What the applications page does beyond the flows in Applications.test.jsx.
import "@testing-library/jest-dom/vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import {
  captureDownloads,
  download,
  fakeApi,
  held,
  openApp,
  page,
  reply,
  signIn,
  wait,
} from "../../test/flows";

const application = (id, roleTitle, status = "APPLIED") => ({
  id,
  roleTitle,
  companyName: "Acme",
  companyId: 9,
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
const STAGES = [
  "BOOKMARKED",
  "APPLIED",
  "INTERVIEWING",
  "OFFER_RECEIVED",
  "REJECTED",
  "WITHDRAWN",
];
const board = (...applications) =>
  STAGES.map((status) => {
    const list = applications.filter((item) => item.status === status);
    return { status, count: list.length, applications: list };
  });
const column = () =>
  screen
    .getByRole("heading", { level: 2, name: /^Applied/ })
    .closest(".ap-column");
const roles = () =>
  [...column().querySelectorAll(".ap-card strong")].map(
    (item) => item.textContent,
  );
const card = (roleTitle) => screen.getByText(roleTitle).closest("article");
const openPage = async (path = "/applications") => {
  openApp(path);
  await wait(350);
  await screen.findByRole("heading", { level: 2, name: /^Applied/ });
};
const openTable = async () => {
  await openPage();
  await userEvent.click(screen.getByRole("button", { name: "Table" }));
};

beforeEach(() => signIn());

it("moves a card within its column to where it is dropped", async () => {
  const [one, two, three] = [
    application(1, "One"),
    application(2, "Two"),
    application(3, "Three"),
  ];
  const answer = held();
  const api = fakeApi({
    "GET /applications/board": board(one, two, three),
    "PATCH /applications/3/status": () => answer.promise,
  });
  await openPage();
  const carried = {};
  const dataTransfer = {
    setData: (type, value) => {
      carried[type] = value;
    },
    getData: (type) => carried[type],
  };

  fireEvent.dragStart(card("Three"), { dataTransfer });
  fireEvent.drop(card("One"), { dataTransfer });

  await waitFor(() => expect(roles()).toEqual(["Three", "One", "Two"]));
  await waitFor(() =>
    expect(api.sent("PATCH /applications/3/status")).toHaveLength(1),
  );
  expect(api.sent("PATCH /applications/3/status")[0].body).toEqual({
    status: "APPLIED",
    sortOrder: 0,
  });
});

it("asks for the board and the table once each", async () => {
  const api = fakeApi({
    "GET /applications/board": board(),
    "GET /applications": page([]),
  });
  await openPage();
  expect(api.sent("GET /applications/board")).toHaveLength(1);

  await userEvent.click(screen.getByRole("button", { name: "Table" }));
  await wait(350);
  expect(api.sent("GET /applications")).toHaveLength(1);
});

it("reads a view again when it is switched back to", async () => {
  const api = fakeApi({
    "GET /applications/board": board(application(1, "One")),
    "GET /applications": page([]),
  });
  await openPage();
  const boards = api.sent("GET /applications/board").length;
  await userEvent.click(screen.getByRole("button", { name: "Table" }));
  await screen.findByText("No applications found");
  const lists = api.sent("GET /applications").length;

  await userEvent.click(screen.getByRole("button", { name: "Board" }));
  expect(await screen.findByText("One")).toBeInTheDocument();
  await waitFor(() =>
    expect(api.sent("GET /applications/board")).toHaveLength(boards + 1),
  );
  await userEvent.click(screen.getByRole("button", { name: "Table" }));
  await waitFor(() =>
    expect(api.sent("GET /applications")).toHaveLength(lists + 1),
  );
});

it("opens the form asked for in the address, once", async () => {
  fakeApi({ "GET /applications/board": board() });
  openApp("/applications?new=1");

  expect(
    await screen.findByRole("dialog", { name: "Add application" }),
  ).toBeInTheDocument();
  await waitFor(() => expect(window.location.search).toBe(""));
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("sends numbers for salaries and nothing for empty fields", async () => {
  const api = fakeApi({
    "GET /applications/board": board(),
    "GET /companies/search": [],
    "POST /applications": reply(201, application(5, "Engineer")),
    "GET /applications/5": application(5, "Engineer"),
    "GET /applications/5/history": [],
  });
  await openPage();
  await userEvent.click(
    screen.getByRole("button", { name: "Add application" }),
  );
  const form = within(screen.getByRole("dialog", { name: "Add application" }));

  await userEvent.type(
    form.getByPlaceholderText("Search or type a company"),
    "Acme",
  );
  await userEvent.type(
    form.getByRole("textbox", { name: "Role title" }),
    "Engineer",
  );
  await userEvent.type(form.getByLabelText("Minimum salary"), "100000.5");
  await userEvent.click(form.getByRole("button", { name: "Save application" }));

  await waitFor(() => expect(api.sent("POST /applications")).toHaveLength(1));
  expect(api.sent("POST /applications")[0].body).toMatchObject({
    salaryMin: 100000.5,
    salaryMax: null,
    salaryCurrency: "USD",
    salaryPeriod: "YEARLY",
    location: null,
    appliedDate: null,
    status: "BOOKMARKED",
  });
});

it("asks for nothing while the applied dates are the wrong way round", async () => {
  const api = fakeApi({
    "GET /applications/board": board(),
    "GET /applications": page([application(1, "One")]),
  });
  await openTable();
  await screen.findByRole("cell", { name: "One" });

  await userEvent.type(screen.getByLabelText("To"), "2026-01-01");
  await waitFor(() => expect(api.sent("GET /applications")).toHaveLength(2));
  await userEvent.type(screen.getByLabelText("Applied from"), "2026-02-01");

  expect(
    screen.getByText("Applied-from date must not be after applied-to date."),
  ).toBeInTheDocument();
  await wait(50);
  expect(api.sent("GET /applications")).toHaveLength(2);
  expect(screen.getByRole("cell", { name: "One" })).toBeInTheDocument();
});

it("asks for the page and number of rows chosen below the table", async () => {
  const api = fakeApi({
    "GET /applications/board": board(),
    "GET /applications": {
      content: [application(1, "One")],
      number: 0,
      size: 20,
      totalElements: 25,
      totalPages: 2,
      first: true,
      last: false,
    },
  });
  await openTable();
  await screen.findByText("25 results");

  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() =>
    expect(api.sent("GET /applications").at(-1).query.page).toBe("1"),
  );
  await screen.findByRole("cell", { name: "One" });
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: /^Rows/ }),
    "50",
  );
  await waitFor(() =>
    expect(api.sent("GET /applications").at(-1).query).toMatchObject({
      page: "0",
      size: "50",
    }),
  );
});

it("exports the applications from the table", async () => {
  const saved = captureDownloads();
  fakeApi({
    "GET /applications/board": board(),
    "GET /applications": page([]),
    "GET /export/applications": download("applications.csv"),
  });
  await openPage();
  expect(
    screen.queryByRole("button", { name: "Export CSV" }),
  ).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Table" }));
  await userEvent.click(screen.getByRole("button", { name: "Export CSV" }));

  await waitFor(() => expect(saved).toEqual(["applications.csv"]));
});

it("says when the board cannot be loaded", async () => {
  fakeApi({ "GET /applications/board": reply(500, { message: "Down" }) });
  openApp("/applications");

  expect(await screen.findByText("Down")).toBeInTheDocument();
});
