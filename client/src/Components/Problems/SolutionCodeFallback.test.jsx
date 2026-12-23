// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SolutionCode } from "./SolutionCode";

vi.mock("./CodeEditor", () => {
  throw new Error("download failed");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("falls back to an editable text box when the editor cannot load", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const onCodeChange = vi.fn();
  render(
    <SolutionCode
      code="x = 1"
      language="python"
      onCodeChange={onCodeChange}
      onLanguageChange={() => {}}
    />,
  );

  await screen.findByText(
    "The code editor could not load. Reload the page to try again.",
  );
  const box = screen.getByRole("textbox", { name: "Solution code" });
  expect(box).toHaveValue("x = 1");
  fireEvent.change(box, { target: { value: "x = 2" } });
  expect(onCodeChange).toHaveBeenCalledWith("x = 2");
});
