// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { fakeApi, openApp, reply, sam, signIn } from "../../test/flows";

const homeRoutes = {
  "GET /dashboard": {},
  "GET /problems": { content: [], last: true },
  "GET /documents": [],
};

const logIn = async (identifier, password) => {
  await userEvent.type(
    screen.getByPlaceholderText("username/email"),
    identifier,
  );
  await userEvent.type(screen.getByPlaceholderText("password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Log In" }));
};

it("logs in and sends the new token with what follows", async () => {
  const api = fakeApi({
    ...homeRoutes,
    "POST /auth/login": { token: "fresh-token", user: sam },
  });
  openApp("/login?mode=login");

  await logIn("sam", "correct-horse");

  expect(
    await screen.findByRole("heading", { level: 1, name: /Sam/ }),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/home");
  expect(api.sent("POST /auth/login")[0].body).toEqual({
    identifier: "sam",
    password: "correct-horse",
  });
  await waitFor(() => expect(api.sent("GET /dashboard")).toHaveLength(1));
  expect(api.sent("GET /dashboard")[0].headers.Authorization).toBe(
    "Bearer fresh-token",
  );
});

it("says why a login was refused and stays signed out", async () => {
  fakeApi({
    "POST /auth/login": reply(401, { message: "Invalid username or password" }),
  });
  openApp("/login?mode=login");

  await logIn("sam", "wrong-password");

  expect(
    await screen.findByText("Invalid username or password"),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/login");
  expect(localStorage.getItem("authToken")).toBeNull();
});

it("logs out on the server and in this browser", async () => {
  signIn(sam, "kept-token");
  const api = fakeApi({
    "GET /users/1": sam,
    "POST /auth/logout": reply(204),
  });
  openApp("/settings");

  await userEvent.click(await screen.findByRole("button", { name: "Log out" }));

  await waitFor(() => expect(window.location.pathname).toBe("/login"));
  expect(localStorage.getItem("authToken")).toBeNull();
  expect(localStorage.getItem("user")).toBeNull();
  expect(api.sent("POST /auth/logout")[0].headers.Authorization).toBe(
    "Bearer kept-token",
  );
  // the pages of the app ask for a login again
  cleanup();
  openApp("/documents");
  expect(window.location.pathname).toBe("/login");
});

it("asks to log in again when the server no longer accepts the token", async () => {
  signIn(sam, "old-token");
  const api = fakeApi({ "GET /documents": reply(401) });
  openApp("/documents");

  await waitFor(() => expect(window.location.pathname).toBe("/login"));
  expect(localStorage.getItem("authToken")).toBeNull();
  expect(api.sent("POST /auth/logout")).toHaveLength(0);
});
