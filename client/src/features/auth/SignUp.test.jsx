// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { fakeApi, openApp, reply, sam, signIn } from "../../test/flows";

const homeRoutes = {
  "GET /dashboard": {},
  "GET /problems": { content: [], last: true },
  "GET /documents": [],
};

const fill = async (values) => {
  for (const [placeholder, value] of Object.entries(values))
    await userEvent.type(screen.getByPlaceholderText(placeholder), value);
};
const account = {
  "first name": "Sam",
  "last name": "Doe",
  email: "sam@example.com",
  password: "correct-horse",
  username: "sam",
};
const signUp = () =>
  userEvent.click(screen.getByRole("button", { name: "Sign Up" }));

it("creates the account and opens the home page", async () => {
  const api = fakeApi({
    ...homeRoutes,
    "POST /auth/register": { token: "new-token", user: sam },
  });
  openApp("/login");

  await fill(account);
  await signUp();

  expect(
    await screen.findByRole("heading", { level: 1, name: /Sam/ }),
  ).toBeInTheDocument();
  expect(api.sent("POST /auth/register")[0].body).toEqual({
    firstName: "Sam",
    lastName: "Doe",
    email: "sam@example.com",
    plainPassword: "correct-horse",
    username: "sam",
  });
  expect(localStorage.getItem("authToken")).toBe("new-token");
});

it("shows what was refused next to each field, until the form is switched", async () => {
  fakeApi({
    "POST /auth/register": reply(400, {
      message: "One or more fields are invalid",
      fieldErrors: { email: "Email is already in use" },
    }),
  });
  openApp("/login");

  await fill(account);
  await signUp();

  expect(
    await screen.findByText("Email is already in use"),
  ).toBeInTheDocument();
  expect(screen.getByPlaceholderText("email")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(screen.getByPlaceholderText("username")).toHaveAttribute(
    "aria-invalid",
    "false",
  );
  expect(
    screen.getByText("One or more fields are invalid"),
  ).toBeInTheDocument();

  await userEvent.click(screen.getByText("Login"));

  expect(
    screen.queryByText("One or more fields are invalid"),
  ).not.toBeInTheDocument();
  expect(screen.getByPlaceholderText("username/email")).toHaveAttribute(
    "aria-invalid",
    "false",
  );
});

it("takes someone who is signed in past the login page", async () => {
  signIn();
  fakeApi(homeRoutes);
  openApp("/login");

  expect(
    await screen.findByRole("heading", { level: 1, name: /Sam/ }),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/home");
});
