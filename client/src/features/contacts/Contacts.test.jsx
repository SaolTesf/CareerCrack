// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { fakeApi, openApp, page, reply, signIn } from "../../test/flows";

const dana = {
  id: 7,
  companyId: 1,
  companyName: "Acme",
  name: "Dana",
  contactRole: "Recruiter",
  email: "dana@acme.example",
  phone: "555-0100",
  linkedinUrl: "https://linkedin.example/dana",
  notes: null,
  updatedAt: "2026-01-05T12:00:00Z",
};
const lee = {
  ...dana,
  id: 8,
  name: "Lee",
  linkedinUrl: "javascript:alert(1)",
};
const list = { "GET /contacts": page([dana, lee]) };

beforeEach(() => signIn());

const row = (name) => screen.getByRole("cell", { name }).closest("tr");
const dialog = (name) => within(screen.getByRole("dialog", { name }));

it("lists the contacts with their company, and links only web profiles", async () => {
  const api = fakeApi(list);
  openApp("/contacts");

  await screen.findByRole("cell", { name: "Dana" });

  expect(api.sent("GET /contacts")[0].query).toEqual({
    page: "0",
    size: "20",
    sortBy: "name",
    ascending: "true",
  });
  expect(within(row("Dana")).getByText("Acme")).toBeInTheDocument();
  expect(
    within(row("Dana")).getByRole("link", { name: "Profile" }),
  ).toHaveAttribute("href", "https://linkedin.example/dana");
  expect(within(row("Lee")).queryByRole("link")).not.toBeInTheDocument();
});

// the server names each contact's company, so there is nothing to look up
it("asks nothing more for each contact", async () => {
  fakeApi({
    "GET /contacts": page([{ ...dana, companyName: null }]),
  });
  openApp("/contacts");

  expect(await screen.findByRole("cell", { name: "Dana" })).toBeInTheDocument();
});

it("sorts by a column, and the other way when it is chosen again", async () => {
  const api = fakeApi(list);
  openApp("/contacts");
  await screen.findByRole("cell", { name: "Dana" });

  await userEvent.click(screen.getByRole("columnheader", { name: /^Company/ }));
  await waitFor(() => expect(api.sent("GET /contacts")).toHaveLength(2));
  expect(api.sent("GET /contacts")[1].query).toMatchObject({
    sortBy: "company.name",
    ascending: "true",
  });

  await screen.findByRole("cell", { name: "Dana" });
  await userEvent.click(screen.getByRole("columnheader", { name: /^Company/ }));
  await waitFor(() => expect(api.sent("GET /contacts")).toHaveLength(3));
  expect(api.sent("GET /contacts")[2].query.ascending).toBe("false");
});

it("adds a contact at a company picked from the search", async () => {
  const api = fakeApi({
    ...list,
    "GET /companies/search": ({ query }) =>
      query.q === "Glo" || query.q === "Globex"
        ? [{ id: 2, name: "Globex", industry: "Energy" }]
        : [],
    "POST /contacts": reply(201, { ...dana, id: 9 }),
  });
  openApp("/contacts");
  await screen.findByRole("cell", { name: "Dana" });

  await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
  const form = dialog("Add contact");
  await userEvent.type(
    form.getByPlaceholderText("Search or type a company"),
    "Glo",
  );
  await userEvent.click(await form.findByRole("button", { name: /^Globex/ }));
  await userEvent.type(form.getByLabelText("Name"), "Sasha");
  await userEvent.click(form.getByRole("button", { name: "Save contact" }));

  await waitFor(() => expect(api.sent("GET /contacts")).toHaveLength(2));
  expect(api.sent("POST /contacts")[0].body).toMatchObject({
    companyId: 2,
    name: "Sasha",
    email: null,
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("edits a contact, starting from its company", async () => {
  const api = fakeApi({
    ...list,
    "GET /companies/search": [],
    "PUT /contacts/7": ({ body }) => ({ ...dana, ...body }),
  });
  openApp("/contacts");
  await screen.findByRole("cell", { name: "Dana" });

  await userEvent.click(
    within(row("Dana")).getByRole("button", { name: "Edit" }),
  );
  const form = dialog("Edit contact");
  expect(form.getByPlaceholderText("Search or type a company")).toHaveValue(
    "Acme",
  );
  await userEvent.type(form.getByLabelText("Phone"), "1");
  await userEvent.click(form.getByRole("button", { name: "Save contact" }));

  await waitFor(() => expect(api.sent("GET /contacts")).toHaveLength(2));
  expect(api.sent("PUT /contacts/7")[0].body).toMatchObject({
    companyId: 1,
    phone: "555-01001",
  });
});

it("says next to the field why a contact was refused", async () => {
  fakeApi({
    ...list,
    "POST /contacts": reply(400, {
      message: "One or more fields are invalid",
      fieldErrors: { name: "Name is required" },
    }),
  });
  openApp("/contacts");
  await screen.findByRole("cell", { name: "Dana" });

  await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
  await userEvent.type(dialog("Add contact").getByLabelText("Name"), " ");
  await userEvent.click(screen.getByRole("button", { name: "Save contact" }));

  expect(await screen.findByText("Name is required")).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

it("deletes a contact after asking twice", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const api = fakeApi({ ...list, "DELETE /contacts/7": reply(204) });
  openApp("/contacts");
  await screen.findByRole("cell", { name: "Dana" });

  await userEvent.click(
    within(row("Dana")).getByRole("button", { name: "Delete" }),
  );
  expect(api.sent("DELETE /contacts/7")).toHaveLength(0);
  await userEvent.click(
    within(row("Dana")).getByRole("button", { name: "Confirm?" }),
  );

  await waitFor(() => expect(api.sent("GET /contacts")).toHaveLength(2));
  expect(api.sent("DELETE /contacts/7")).toHaveLength(1);
});
