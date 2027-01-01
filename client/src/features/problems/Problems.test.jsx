// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createQueryClient } from "../../api/queryClient";
import { problemService } from "./api";
import Problems from "./Problems";

vi.mock("./api", async (original) => ({
  ...(await original()),
  problemService: { getAllMine: vi.fn(), update: vi.fn() },
  tagService: { getAll: vi.fn().mockResolvedValue([]) },
}));

const CODE = "def f(x):\n    return x\n";
const slow = { timeout: 3000 };

const load = (changes) => {
  const problem = {
    id: 1,
    categoryName: "LEETCODE",
    title: "Two Sum",
    externalLink: null,
    difficulty: "easy",
    status: "TODO",
    description: null,
    solution: "Use a hash map",
    code: CODE,
    codeLanguage: "python",
    tags: [],
    ...changes,
  };
  problemService.getAllMine.mockResolvedValue([problem]);
  problemService.update.mockImplementation(async (id, body) => ({
    ...problem,
    ...body,
  }));
  render(
    <QueryClientProvider client={createQueryClient()}>
      <Problems />
    </QueryClientProvider>,
  );
};

const expand = async () => {
  await screen.findByText("Two Sum");
  await userEvent.click(
    screen.getByRole("button", { name: /expand|details/i }),
  );
};
const saveButton = () => screen.getByRole("button", { name: "Save changes" });
const editNotes = () =>
  fireEvent.change(screen.getByPlaceholderText("Approach, complexity..."), {
    target: { value: "Two pointers" },
  });

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("shows the saved code and language", async () => {
  load();
  await expand();
  expect(screen.getByLabelText("Language")).toHaveValue("python");
  expect(
    await screen.findByRole("textbox", { name: "Solution code" }, slow),
  ).toHaveTextContent("def f(x):");
});

it("saves a new language with the original code", async () => {
  load();
  await expand();
  await userEvent.selectOptions(screen.getByLabelText("Language"), "Go");
  await userEvent.click(saveButton());
  await waitFor(() => expect(problemService.update).toHaveBeenCalled());
  expect(problemService.update).toHaveBeenCalledWith(
    1,
    expect.objectContaining({ code: CODE, codeLanguage: "go" }),
  );
});

it("keeps the code when the status is changed in the table", async () => {
  load();
  await screen.findByText("Two Sum");
  const row = screen.getByText("Two Sum").closest("tr");
  await userEvent.click(
    [...row.querySelectorAll("button")].find((b) => b.textContent === "To do"),
  );
  await userEvent.selectOptions(row.querySelector("select"), "SOLVED");
  await waitFor(() => expect(problemService.update).toHaveBeenCalled());
  expect(problemService.update).toHaveBeenCalledWith(
    1,
    expect.objectContaining({
      status: "SOLVED",
      code: CODE,
      codeLanguage: "python",
    }),
  );
});

it("does not allow saving code that is too long", async () => {
  load({ code: "x".repeat(20001) });
  await expand();
  editNotes();
  expect(saveButton()).toBeDisabled();
});

it("allows saving code with a syntax error", async () => {
  load({ code: "def f(x)\n    return x" });
  await expand();
  await screen.findByText("1 syntax error: line 1", {}, slow);
  expect(saveButton()).toBeDisabled();
  editNotes();
  expect(saveButton()).toBeEnabled();
});

it("keeps the typed changes when saving fails", async () => {
  load();
  await expand();
  problemService.update.mockRejectedValue(new Error("Server is down"));
  await userEvent.selectOptions(screen.getByLabelText("Language"), "Go");
  editNotes();
  await userEvent.click(saveButton());
  await screen.findByText("Server is down");
  expect(screen.getByLabelText("Language")).toHaveValue("go");
  expect(screen.getByPlaceholderText("Approach, complexity...")).toHaveValue(
    "Two pointers",
  );
  expect(saveButton()).toBeEnabled();
});
