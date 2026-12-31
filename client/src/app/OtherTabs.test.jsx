// @vitest-environment jsdom
// Another tab of the same browser signing out, or signing somebody else in.
import "@testing-library/jest-dom/vitest";
import { act, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { fakeApi, openApp, page, sam, signIn } from "../test/flows";

const company = (id, name) => ({
  id,
  name,
  industry: null,
  location: null,
  website: null,
  notes: null,
  updatedAt: "2026-12-01T10:00:00Z",
});

// each token is answered with its own user's companies
const server = () =>
  fakeApi({
    "GET /companies": ({ headers }) =>
      page([
        headers.Authorization === "Bearer token"
          ? company(1, "Acme")
          : company(2, "Globex"),
      ]),
  });

// writes what another tab would, and tells this one the way a browser does
const otherTabStores = (key, value) => {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key }));
  });
};

beforeEach(() => signIn());

it("shows the new user's data once another tab signs somebody else in", async () => {
  server();
  openApp("/companies");
  await screen.findByText("Acme");

  otherTabStores("authToken", "other-token");
  otherTabStores("user", JSON.stringify({ ...sam, id: 2, firstName: "Kim" }));

  expect(await screen.findByText("Globex")).toBeInTheDocument();
  expect(screen.queryByText("Acme")).not.toBeInTheDocument();
});

it("goes to the login page once another tab signs out", async () => {
  server();
  openApp("/companies");
  await screen.findByText("Acme");

  otherTabStores("authToken", null);
  otherTabStores("user", null);

  await waitFor(() => expect(window.location.pathname).toBe("/login"));
  expect(screen.queryByText("Acme")).not.toBeInTheDocument();
});
