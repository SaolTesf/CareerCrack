// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { fakeApi, openApp } from "../test/flows";

it.each([
  "/home",
  "/dashboard",
  "/problems",
  "/applications",
  "/applications/1",
  "/calendar",
  "/companies",
  "/contacts",
  "/documents",
  "/import-export",
  "/settings",
])("sends a signed-out visitor of %s to the login page", (path) => {
  // nothing may be asked of the server on the way
  fakeApi({});
  openApp(path);

  expect(window.location.pathname).toBe("/login");
  expect(screen.getByPlaceholderText("first name")).toBeInTheDocument();
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
});
