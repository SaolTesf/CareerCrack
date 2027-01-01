// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { SolutionCode } from "./SolutionCode";

afterEach(cleanup);

const slow = { timeout: 3000 };
const VALID = "def f(x):\n    return x";

const setup = (props) => {
  const all = {
    code: "",
    language: "",
    onCodeChange: vi.fn(),
    onLanguageChange: vi.fn(),
    ...props,
  };
  const view = render(<SolutionCode {...all} />);
  return {
    ...all,
    rerender: (next) => view.rerender(<SolutionCode {...all} {...next} />),
  };
};

const findEditor = () =>
  screen.findByRole("textbox", { name: "Solution code" }, slow);
const noCodeOption = () => screen.getByRole("option", { name: "No code" });

it("shows no editor without a language", () => {
  setup();
  expect(
    screen.queryByRole("textbox", { name: "Solution code" }),
  ).not.toBeInTheDocument();
});

it("reports the picked language", async () => {
  const { onLanguageChange } = setup();
  await userEvent.selectOptions(screen.getByLabelText("Language"), "Python");
  expect(onLanguageChange).toHaveBeenCalledWith("python");
});

it("shows valid code and says no errors were found", async () => {
  setup({ code: VALID, language: "python" });
  const editor = await findEditor();
  expect(editor).toHaveTextContent("def f(x):");
  expect(editor).toHaveTextContent("return x");
  await screen.findByText("No syntax errors found", {}, slow);
});

it("names the line of a syntax error", async () => {
  setup({ code: "def f(x)\n    return x", language: "python" });
  await screen.findByText("1 syntax error: line 1", {}, slow);
});

it("lists at most five lines", async () => {
  setup({
    code: Array(7).fill("const = 1;").join("\n"),
    language: "javascript",
  });
  await screen.findByText(
    /^\d+ syntax errors: lines 1, 2, 3, 4, 5\.\.\.$/,
    {},
    slow,
  );
});

it("checks again when the language changes", async () => {
  const { rerender } = setup({ code: VALID, language: "python" });
  await screen.findByText("No syntax errors found", {}, slow);

  rerender({ language: "java" });

  // The old result must not be shown for the new language, even briefly.
  expect(screen.queryByText("No syntax errors found")).not.toBeInTheDocument();
  expect(screen.getByText("Checking syntax...")).toBeInTheDocument();
  await screen.findByText(/syntax errors?: line/, {}, slow);
});

it("shows no result for blank code", async () => {
  setup({ code: " \n", language: "python" });
  await findEditor();
  await waitFor(() =>
    expect(screen.queryByText(/syntax/i)).not.toBeInTheDocument(),
  );
});

it("disables No code while there is code", () => {
  setup({ code: VALID, language: "python" });
  expect(noCodeOption()).toBeDisabled();
});

it("enables No code when the code is empty", () => {
  setup({ code: "", language: "python" });
  expect(noCodeOption()).toBeEnabled();
});
