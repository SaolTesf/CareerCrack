// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("../features/home/Home", () => ({ Home: () => <h1>Home page</h1> }));

const HEADLINE = "Know where every application stands.";

const openAt = (path) => {
  window.history.pushState({}, "", path);
  render(<App />);
};
const signIn = () => {
  localStorage.setItem("authToken", "token");
  localStorage.setItem("user", JSON.stringify({ id: 1, username: "sam" }));
};
const header = () => within(screen.getByRole("banner"));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("greets signed-out visitors with the landing page", () => {
  openAt("/");

  expect(
    screen.getByRole("heading", { level: 1, name: HEADLINE }),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/");
});

it("takes signed-in visitors from the front page to their home page", () => {
  signIn();
  openAt("/");

  expect(screen.getByRole("heading", { name: "Home page" })).toBeVisible();
  expect(screen.queryByText(HEADLINE)).not.toBeInTheDocument();
  expect(window.location.pathname).toBe("/home");
});

it("opens the sign-up form from the landing page", async () => {
  openAt("/");
  await userEvent.click(header().getByRole("link", { name: "Sign up" }));

  expect(screen.getByPlaceholderText("first name")).toBeInTheDocument();
});

it("opens the login form from the landing page", async () => {
  openAt("/");
  await userEvent.click(header().getByRole("link", { name: "Log in" }));

  expect(screen.getByPlaceholderText("username/email")).toBeInTheDocument();
  expect(screen.queryByPlaceholderText("first name")).not.toBeInTheDocument();
});

it("says so when an address leads nowhere", () => {
  openAt("/no-such-page");

  expect(
    screen.getByRole("heading", { name: "Page not found" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Go to the start page" }),
  ).toHaveAttribute("href", "/");
});

it("offers no password help that does not exist", () => {
  openAt("/login?mode=login");

  expect(screen.queryByText(/forgot password/i)).not.toBeInTheDocument();
});

it("shows no search box that does not search", () => {
  signIn();
  openAt("/home");

  expect(screen.getByRole("navigation")).toBeInTheDocument();
  expect(screen.queryByPlaceholderText("Search")).not.toBeInTheDocument();
});

it("still starts on the sign-up form at the plain login address", () => {
  openAt("/login");

  expect(screen.getByPlaceholderText("first name")).toBeInTheDocument();
});
