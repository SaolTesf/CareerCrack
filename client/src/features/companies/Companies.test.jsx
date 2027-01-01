// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { fakeApi, openApp, page, reply, signIn } from "../../test/flows";

const acme = {
  id: 1,
  name: "Acme",
  website: "https://acme.example",
  industry: "Robots",
  location: "Austin",
  notes: "Met at a fair",
  updatedAt: "2026-01-05T12:00:00Z",
};
const globex = {
  id: 2,
  name: "Globex",
  website: "javascript:alert(1)",
  industry: "Energy",
  location: "Boston",
  notes: null,
  updatedAt: "2026-01-06T12:00:00Z",
};
const dana = {
  id: 7,
  companyId: 1,
  companyName: "Acme",
  name: "Dana",
  contactRole: "Recruiter",
  email: "dana@acme.example",
  phone: null,
  linkedinUrl: null,
  notes: null,
};
const routes = (more) => ({
  "GET /companies": page([acme, globex]),
  "GET /companies/1/contacts": [dana],
  ...more,
});

beforeEach(() => signIn());

const row = (name) => screen.getByRole("cell", { name }).closest("tr");
const drawer = () => within(screen.getByRole("complementary"));
const dialog = (name) => within(screen.getByRole("dialog", { name }));
// the delete buttons ask twice: once on the button, once in the browser
const confirmDelete = async (within) => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await userEvent.click(within.getByRole("button", { name: "Delete" }));
  await userEvent.click(within.getByRole("button", { name: "Confirm?" }));
};

it("lists the companies, and links only web addresses", async () => {
  const api = fakeApi(routes());
  openApp("/companies");

  await screen.findByRole("cell", { name: "Acme" });

  expect(api.sent("GET /companies")[0].query).toEqual({
    page: "0",
    size: "20",
    sortBy: "name",
    ascending: "true",
  });
  expect(
    within(row("Acme")).getByRole("link", { name: "https://acme.example" }),
  ).toHaveAttribute("href", "https://acme.example");
  expect(within(row("Globex")).queryByRole("link")).not.toBeInTheDocument();
});

it("sorts by a column, and the other way when it is chosen again", async () => {
  const api = fakeApi(routes());
  openApp("/companies");
  await screen.findByRole("cell", { name: "Acme" });

  await userEvent.click(screen.getByRole("columnheader", { name: /^Name/ }));
  await waitFor(() => expect(api.sent("GET /companies")).toHaveLength(2));
  expect(api.sent("GET /companies")[1].query.ascending).toBe("false");

  await userEvent.click(
    await screen.findByRole("columnheader", { name: /^Industry/ }),
  );
  await waitFor(() => expect(api.sent("GET /companies")).toHaveLength(3));
  expect(api.sent("GET /companies")[2].query).toMatchObject({
    sortBy: "industry",
    ascending: "true",
  });

  // the website column does not sort
  await userEvent.click(
    await screen.findByRole("columnheader", { name: /^Website/ }),
  );
  expect(api.sent("GET /companies")).toHaveLength(3);
});

it("asks for the page and number of rows chosen below the table", async () => {
  const api = fakeApi(
    routes({
      "GET /companies": {
        content: [acme],
        number: 0,
        size: 20,
        totalElements: 25,
        totalPages: 2,
        first: true,
        last: false,
      },
    }),
  );
  openApp("/companies");
  await screen.findByText("25 results");

  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(api.sent("GET /companies")).toHaveLength(2));
  expect(api.sent("GET /companies")[1].query.page).toBe("1");

  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: /^Rows/ }),
    "50",
  );
  await waitFor(() => expect(api.sent("GET /companies")).toHaveLength(3));
  expect(api.sent("GET /companies")[2].query).toMatchObject({
    page: "0",
    size: "50",
  });
});

it("filters the companies on the page", async () => {
  fakeApi(routes());
  openApp("/companies");
  await screen.findByRole("cell", { name: "Acme" });

  await userEvent.type(
    screen.getByPlaceholderText("Search this page"),
    "boston",
  );

  expect(screen.queryByRole("cell", { name: "Acme" })).not.toBeInTheDocument();
  expect(screen.getByRole("cell", { name: "Globex" })).toBeInTheDocument();

  await userEvent.type(screen.getByPlaceholderText("Search this page"), "x");
  expect(screen.getByText("No matching companies")).toBeInTheDocument();
});

it("adds a company with its empty fields left empty", async () => {
  const api = fakeApi(
    routes({ "POST /companies": reply(201, { ...acme, id: 3 }) }),
  );
  openApp("/companies");
  await screen.findByRole("cell", { name: "Acme" });

  await userEvent.click(screen.getByRole("button", { name: "Add company" }));
  await userEvent.type(
    dialog("Add company").getByLabelText("Company name"),
    "  Initech ",
  );
  await userEvent.click(screen.getByRole("button", { name: "Save company" }));

  await waitFor(() => expect(api.sent("GET /companies")).toHaveLength(2));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(api.sent("POST /companies")[0].body).toEqual({
    name: "Initech",
    website: null,
    industry: null,
    location: null,
    notes: null,
  });
});

it.each([
  [409, { message: "A company with this name already exists" }],
  [
    400,
    {
      message: "One or more fields are invalid",
      fieldErrors: { name: "A company with this name already exists" },
    },
  ],
])(
  "keeps the form open and says why a save was refused (%s)",
  async (status, body) => {
    fakeApi(routes({ "POST /companies": reply(status, body) }));
    openApp("/companies");
    await screen.findByRole("cell", { name: "Acme" });

    await userEvent.click(screen.getByRole("button", { name: "Add company" }));
    await userEvent.type(
      dialog("Add company").getByLabelText("Company name"),
      "Acme",
    );
    await userEvent.click(screen.getByRole("button", { name: "Save company" }));

    expect(
      await screen.findByText("A company with this name already exists"),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  },
);

it("opens a company, and shows what was changed in it", async () => {
  const api = fakeApi(
    routes({
      "PUT /companies/1": ({ body }) => ({ ...acme, ...body }),
    }),
  );
  openApp("/companies");
  await userEvent.click(await screen.findByRole("cell", { name: "Acme" }));
  expect(await drawer().findByText("Dana")).toBeInTheDocument();
  expect(drawer().getByText("Met at a fair")).toBeInTheDocument();

  await userEvent.click(
    within(row("Acme")).getByRole("button", { name: "Edit" }),
  );
  const location = dialog("Edit company").getByLabelText("Location");
  await userEvent.clear(location);
  await userEvent.type(location, "Denver");
  await userEvent.click(screen.getByRole("button", { name: "Save company" }));

  expect(await drawer().findByText("Denver")).toBeInTheDocument();
  expect(api.sent("PUT /companies/1")[0].body.location).toBe("Denver");
});

it("opens the company named in the address", async () => {
  fakeApi(routes({ "GET /companies/1": acme }));
  openApp("/companies?companyId=1");

  await screen.findByRole("complementary");
  expect(await drawer().findByText("Dana")).toBeInTheDocument();
  expect(drawer().getByRole("heading", { name: "Acme" })).toBeInTheDocument();
});

it("adds a contact to the open company", async () => {
  const api = fakeApi(
    routes({ "POST /contacts": reply(201, { ...dana, id: 8, name: "Lee" }) }),
  );
  openApp("/companies");
  await userEvent.click(await screen.findByRole("cell", { name: "Acme" }));
  await drawer().findByText("Dana");

  await userEvent.click(drawer().getByRole("button", { name: "Add contact" }));
  const form = dialog("Add contact");
  // the company is the open one, so the form does not ask for it
  expect(
    form.queryByPlaceholderText("Search or type a company"),
  ).not.toBeInTheDocument();
  await userEvent.type(form.getByLabelText("Name"), "Lee");
  await userEvent.click(form.getByRole("button", { name: "Save contact" }));

  await waitFor(() =>
    expect(api.sent("GET /companies/1/contacts")).toHaveLength(2),
  );
  expect(api.sent("POST /contacts")[0].body).toEqual({
    companyId: 1,
    name: "Lee",
    contactRole: null,
    email: null,
    phone: null,
    linkedinUrl: null,
    notes: null,
  });
});

it("edits and deletes a contact of the open company", async () => {
  const api = fakeApi(
    routes({
      "PUT /contacts/7": ({ body }) => ({ ...dana, ...body }),
      "DELETE /contacts/7": reply(204),
    }),
  );
  openApp("/companies");
  await userEvent.click(await screen.findByRole("cell", { name: "Acme" }));
  await drawer().findByText("Dana");

  await userEvent.click(drawer().getByRole("button", { name: "Edit" }));
  const role = dialog("Edit contact").getByLabelText("Role");
  expect(role).toHaveValue("Recruiter");
  await userEvent.type(role, " lead");
  await userEvent.click(screen.getByRole("button", { name: "Save contact" }));
  await waitFor(() =>
    expect(api.sent("GET /companies/1/contacts")).toHaveLength(2),
  );
  expect(api.sent("PUT /contacts/7")[0].body).toMatchObject({
    companyId: 1,
    contactRole: "Recruiter lead",
  });

  await confirmDelete(drawer());
  await waitFor(() =>
    expect(api.sent("GET /companies/1/contacts")).toHaveLength(3),
  );
  expect(api.sent("DELETE /contacts/7")).toHaveLength(1);
});

it("deletes the open company and closes it", async () => {
  const api = fakeApi(routes({ "DELETE /companies/1": reply(204) }));
  openApp("/companies");
  await userEvent.click(await screen.findByRole("cell", { name: "Acme" }));
  await drawer().findByText("Dana");

  await confirmDelete(within(row("Acme")));

  await waitFor(() => expect(api.sent("GET /companies")).toHaveLength(2));
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
});

it("shows why the list could not be loaded until it is dismissed", async () => {
  fakeApi({ "GET /companies": reply(500, { message: "Database is down" }) });
  openApp("/companies");

  expect(await screen.findByText("Database is down")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "×" }));
  expect(screen.queryByText("Database is down")).not.toBeInTheDocument();
});
