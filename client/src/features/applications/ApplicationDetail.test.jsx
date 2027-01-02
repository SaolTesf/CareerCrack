// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { fakeApi, openApp, reply, signIn } from "../../test/flows";

const detail = {
  id: 5,
  companyId: 105,
  companyName: "Acme",
  roleTitle: "Backend Engineer",
  status: "APPLIED",
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: "USD",
  salaryPeriod: "YEARLY",
  location: "Berlin",
  workMode: null,
  jobUrl: null,
  jobDescription: "Build APIs",
  notes: null,
  company: { id: 105, name: "Acme" },
  contacts: [],
  documents: [],
  events: [],
  statusHistory: [],
  updatedAt: "2026-12-01T10:00:00Z",
};

beforeEach(() => signIn());

it("saves an edit made on the application's page", async () => {
  let current = detail;
  const api = fakeApi({
    "GET /applications/5": () => current,
    "GET /applications/5/history": [],
    "GET /companies/search": [],
    "PUT /applications/5": ({ body }) => (current = { ...detail, ...body }),
  });
  openApp("/applications/5");
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const form = within(screen.getByRole("dialog", { name: "Edit application" }));
  const role = form.getByRole("textbox", { name: "Role title" });
  expect(role).toHaveValue("Backend Engineer");

  await userEvent.clear(role);
  await userEvent.type(role, "Senior Backend Engineer");
  await userEvent.click(form.getByRole("button", { name: "Save application" }));

  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Senior Backend Engineer",
    }),
  ).toBeInTheDocument();
  expect(api.sent("PUT /applications/5")[0].body).toMatchObject({
    companyId: 105,
    companyName: "Acme",
    roleTitle: "Senior Backend Engineer",
    status: "APPLIED",
    location: "Berlin",
    jobDescription: "Build APIs",
  });
});

it("puts the stage back when the server refuses the change", async () => {
  fakeApi({
    "GET /applications/5": detail,
    "GET /applications/5/history": [],
    "PATCH /applications/5/status": reply(500, {
      message: "Could not move that",
    }),
  });
  openApp("/applications/5");
  const stage = await screen.findByRole("combobox", {
    name: "Application stage",
  });

  await userEvent.selectOptions(stage, "INTERVIEWING");

  expect(await screen.findByText("Could not move that")).toBeInTheDocument();
  expect(stage).toHaveValue("APPLIED");
});
