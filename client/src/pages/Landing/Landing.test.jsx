// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { findSyntaxErrors } from "../../components/Problems/codeSyntax";
import { Landing } from "./Landing";
import { SAMPLE_SOLUTION } from "./landingData";

const renderPage = (page) => render(page, { wrapper: MemoryRouter });

const scrollIntoView = vi.fn();
Element.prototype.scrollIntoView = scrollIntoView; // jsdom has no scrolling

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

it("only links to sections that are on the page", () => {
  const { container } = renderPage(<Landing />);
  const targets = [...container.querySelectorAll('a[href^="#"]')].map((link) =>
    link.getAttribute("href"),
  );

  expect(targets.length).toBeGreaterThan(0);
  targets.forEach((target) =>
    expect(container.querySelector(target), target).not.toBeNull(),
  );
});

// The browser looks for the section before React has drawn the page.
it("opens at the section named in the address", async () => {
  window.history.replaceState(null, "", "/#practice");
  vi.resetModules(); // as if the app was just opened
  const { Landing: OpenedLanding } = await import("./Landing");
  const scrolledTo = () =>
    scrollIntoView.mock.contexts.map((section) => section.id);

  const { unmount } = renderPage(<OpenedLanding />);
  expect(scrolledTo()).toEqual(["practice"]);

  // Coming back later, the browser returns to where the visitor was.
  unmount();
  renderPage(<OpenedLanding />);
  expect(scrolledTo()).toEqual(["practice"]);
});

it("shows sample code with the syntax error it points out", () => {
  const { code, language, errorLine } = SAMPLE_SOLUTION;

  expect(findSyntaxErrors(code, language).map((error) => error.line)).toEqual([
    errorLine,
  ]);
});

it("names the browser tab while it is open", () => {
  document.title = "CareerCrack";
  const { unmount } = renderPage(<Landing />);
  expect(document.title).toBe(
    "CareerCrack: track job applications and practice for interviews",
  );

  unmount();
  expect(document.title).toBe("CareerCrack");
});
