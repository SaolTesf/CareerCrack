// @vitest-environment jsdom
// The problems page against a fake server: what it sends, and what it shows of the answers.
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { fakeApi, openApp, page, reply, signIn, wait } from "../../test/flows";

const problem = (id, title, more) => ({
  id,
  title,
  categoryName: "LEETCODE",
  externalLink: null,
  difficulty: "easy",
  status: "TODO",
  description: null,
  solution: null,
  code: null,
  codeLanguage: null,
  tags: [],
  updatedAt: "2026-12-01T10:00:00Z",
  ...more,
});
const twoSum = problem(1, "Two Sum", { tags: ["arrays"] });
const lru = problem(2, "LRU Cache", {
  difficulty: "hard",
  status: "SOLVED",
  categoryName: "SYSTEM_DESIGN",
});

const server = (problems, more) =>
  fakeApi({
    "GET /problems": page(problems),
    "GET /tags": [{ id: 1, name: "arrays" }],
    ...more,
  });
const openPage = async (first = "Two Sum") => {
  openApp("/problems");
  await screen.findByText(first);
};
const row = (title) => within(screen.getByText(title).closest("tr"));
const titles = () =>
  [...document.querySelectorAll(".pr-row .pr-title button")].map(
    (button) => button.textContent,
  );
const expand = (title) =>
  userEvent.click(row(title).getByRole("button", { name: "Show details" }));

beforeEach(() => signIn());

it("shows the problems, how many are done, and the tags to choose from", async () => {
  const api = server([twoSum, lru]);
  await openPage();

  expect(screen.getByText("LRU Cache")).toBeInTheDocument();
  expect(
    screen.getByText("1 of 2 problems solved or mastered"),
  ).toBeInTheDocument();
  expect(document.querySelector("#pr-tag-options option")).toHaveValue(
    "arrays",
  );
  expect(api.sent("GET /problems")[0].query).toEqual({
    page: "0",
    size: "100",
    sortBy: "id",
    ascending: "false",
  });
});

it("says why the problems cannot be shown", async () => {
  server([], { "GET /problems": reply(500, { message: "Down" }) });
  openApp("/problems");

  expect(await screen.findByText("Down")).toBeInTheDocument();
  expect(screen.getByText(/^No problems yet/)).toBeInTheDocument();
});

it("adds a problem typed in the first row, and opens it", async () => {
  const api = server([twoSum], {
    "POST /problems": reply(201, problem(3, "Word Ladder")),
  });
  await openPage();
  const title = screen.getByRole("textbox", { name: "New problem title" });

  await userEvent.type(title, "abc{Enter}");
  await wait(20);
  await userEvent.clear(title);
  await userEvent.type(title, "  Word Ladder  {Enter}");

  expect(await screen.findByText("Word Ladder")).toBeInTheDocument();
  expect(api.sent("POST /problems")).toHaveLength(1);
  expect(api.sent("POST /problems")[0].body).toEqual({
    categoryId: 1,
    title: "Word Ladder",
    difficulty: "easy",
    status: "TODO",
    tags: [],
  });
  await waitFor(() => expect(title).toHaveValue(""));
  expect(
    row("Word Ladder").getByRole("button", { name: "Hide details" }),
  ).toBeInTheDocument();
});

it("saves a title edited in the table, and not one left with Escape", async () => {
  const api = server([twoSum], {
    "PUT /problems/1": ({ body }) => ({ ...twoSum, title: body.title }),
  });
  await openPage();

  await userEvent.click(screen.getByRole("button", { name: "Two Sum" }));
  await userEvent.type(screen.getByDisplayValue("Two Sum"), " draft{Escape}");
  await wait(20);
  expect(api.sent("PUT /problems/1")).toHaveLength(0);

  await userEvent.click(screen.getByRole("button", { name: "Two Sum" }));
  const field = screen.getByDisplayValue("Two Sum");
  await userEvent.clear(field);
  await userEvent.type(field, "Two Sum II{Enter}");

  expect(await screen.findByText("Two Sum II")).toBeInTheDocument();
  expect(api.sent("PUT /problems/1")[0].body).toEqual({
    category: "LEETCODE",
    title: "Two Sum II",
    externalLink: null,
    difficulty: "easy",
    status: "TODO",
    description: null,
    solution: null,
    code: null,
    codeLanguage: null,
    tags: ["arrays"],
  });
});

it.each([
  ["a title that is too short", "Title must be between 5 and 255 characters"],
  [
    "a link that is not a web address",
    "Link must start with http:// or https://",
  ],
])("refuses %s without asking the server", async (what, message) => {
  const api = server([twoSum]);
  await openPage();

  if (what.startsWith("a title")) {
    await userEvent.click(screen.getByRole("button", { name: "Two Sum" }));
    const field = screen.getByDisplayValue("Two Sum");
    await userEvent.clear(field);
    await userEvent.type(field, "Two{Enter}");
  } else {
    await expand("Two Sum");
    await userEvent.type(screen.getByPlaceholderText("https://"), "ftp://x");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  }

  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(api.sent("PUT /problems/1")).toHaveLength(0);
});

const changeStatus = async (title, status) => {
  await userEvent.click(row(title).getByRole("button", { name: "To do" }));
  await userEvent.selectOptions(
    screen.getByText(title).closest("tr").querySelector("select"),
    status,
  );
};

it("puts a change back, and says why, when the server refuses it", async () => {
  server([twoSum], {
    "PUT /problems/1": reply(500, { message: "Could not save that" }),
  });
  await openPage();

  await changeStatus("Two Sum", "SOLVED");

  expect(await screen.findByText("Could not save that")).toBeInTheDocument();
  expect(
    row("Two Sum").getByRole("button", { name: "To do" }),
  ).toBeInTheDocument();
});

it("takes away a problem that is gone when a change to it is saved", async () => {
  server([twoSum, lru], {
    "PUT /problems/1": reply(404, { message: "Problem not found" }),
  });
  await openPage();

  await changeStatus("Two Sum", "SOLVED");

  await waitFor(() =>
    expect(screen.queryByText("Two Sum")).not.toBeInTheDocument(),
  );
  expect(screen.queryByText("Problem not found")).not.toBeInTheDocument();
});

const deleteProblem = async (title) => {
  await userEvent.click(
    row(title).getByRole("button", { name: "Delete problem" }),
  );
  await userEvent.click(
    row(title).getByRole("button", { name: "Delete problem" }),
  );
};

it.each([
  [204, "Problem deleted"],
  [404, null],
])("deletes on the second click (answer %i)", async (status, message) => {
  const api = server([twoSum, lru], { "DELETE /problems/1": reply(status) });
  await openPage();

  await userEvent.click(
    row("Two Sum").getByRole("button", { name: "Delete problem" }),
  );
  expect(api.sent("DELETE /problems/1")).toHaveLength(0);
  await userEvent.click(
    row("Two Sum").getByRole("button", { name: "Delete problem" }),
  );

  await waitFor(() =>
    expect(screen.queryByText("Two Sum")).not.toBeInTheDocument(),
  );
  await wait(20);
  expect(api.sent("DELETE /problems/1")).toHaveLength(1);
  const toast = document.querySelector(".pr-toast");
  if (message) expect(toast).toHaveTextContent(message);
  else expect(toast).not.toBeInTheDocument();
});

it("puts a problem back when it cannot be deleted", async () => {
  server([twoSum], {
    "DELETE /problems/1": reply(500, { message: "Could not delete that" }),
  });
  await openPage();

  await deleteProblem("Two Sum");

  expect(await screen.findByText("Could not delete that")).toBeInTheDocument();
  expect(screen.getByText("Two Sum")).toBeInTheDocument();
});

it("adds a tag once, whatever its case, and removes tags", async () => {
  let saved = twoSum;
  const api = server([twoSum], {
    "PUT /problems/1": ({ body }) => (saved = { ...twoSum, tags: body.tags }),
    "DELETE /problems/1/tags": () => (saved = { ...saved, tags: ["graphs"] }),
  });
  await openPage();
  await expand("Two Sum");
  const input = screen.getByPlaceholderText("Add a tag, press Enter");

  await userEvent.type(input, "ARRAYS{Enter}");
  await wait(20);
  expect(api.sent("PUT /problems/1")).toHaveLength(0);
  await userEvent.type(input, "graphs{Enter}");
  await waitFor(() => expect(api.sent("GET /tags")).toHaveLength(2));
  expect(api.sent("PUT /problems/1")[0].body.tags).toEqual([
    "arrays",
    "graphs",
  ]);

  await userEvent.click(
    screen.getByRole("button", { name: "Remove tag arrays" }),
  );

  await waitFor(() => expect(api.sent("GET /tags")).toHaveLength(3));
  expect(api.sent("DELETE /problems/1/tags")[0].query).toEqual({
    name: "arrays",
  });
  expect(
    screen.queryByRole("button", { name: "Remove tag arrays" }),
  ).not.toBeInTheDocument();
});

it("reads the problem again when the tag to remove is gone", async () => {
  server([twoSum], {
    "DELETE /problems/1/tags": reply(404, { message: "Tag not found" }),
    "GET /problems/1": problem(1, "Two Sum", { tags: ["hashing"] }),
  });
  await openPage();
  await expand("Two Sum");

  await userEvent.click(
    screen.getByRole("button", { name: "Remove tag arrays" }),
  );

  expect(
    await screen.findByRole("button", { name: "Remove tag hashing" }),
  ).toBeInTheDocument();
  expect(screen.queryByText("Tag not found")).not.toBeInTheDocument();
});

it("filters, sorts and pages the problems, going back to the first page on a new filter", async () => {
  const many = Array.from({ length: 12 }, (_, i) =>
    problem(i + 1, `Problem ${String(i + 1).padStart(2, "0")}`, {
      difficulty: i === 11 ? "hard" : i === 10 ? "medium" : "easy",
      status: i === 11 ? "SOLVED" : "TODO",
      tags: i === 10 ? ["heaps"] : [],
    }),
  );
  server(many);
  await openPage("Problem 01");
  expect(screen.getByText("Showing 1 to 10 of 12")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("Showing 11 to 12 of 12")).toBeInTheDocument();

  await userEvent.type(
    screen.getByRole("textbox", { name: "Search problems" }),
    "0",
  );
  expect(screen.getByText("Showing 1 to 10 of 10")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await userEvent.type(
    screen.getByRole("textbox", { name: "Search problems" }),
    "heap",
  );
  expect(titles()).toEqual(["Problem 11"]);
  await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));

  await userEvent.click(
    screen.getByRole("columnheader", { name: "Difficulty" }),
  );
  await userEvent.click(
    screen.getByRole("columnheader", { name: /^Difficulty/ }),
  );
  expect(titles().slice(0, 2)).toEqual(["Problem 12", "Problem 11"]);

  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Filter by status" }),
    "SOLVED",
  );
  expect(titles()).toEqual(["Problem 12"]);
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Filter by difficulty" }),
    "easy",
  );
  expect(
    screen.getByText(/^No problems match these filters/),
  ).toBeInTheDocument();
});

it("steps back when the last page empties", async () => {
  const many = Array.from({ length: 11 }, (_, i) =>
    problem(i + 1, `Problem ${String(i + 1).padStart(2, "0")}`),
  );
  server(many, { "DELETE /problems/11": reply(204) });
  await openPage("Problem 01");
  await userEvent.click(screen.getByRole("button", { name: "Next" }));

  await deleteProblem("Problem 11");

  expect(await screen.findByText("Problem 01")).toBeInTheDocument();
  expect(screen.getByText("Showing 1 to 10 of 10")).toBeInTheDocument();
});

it.each(["data:text/html,hello", "javascript:alert(1)"])(
  "makes no link of a saved address that is not a web page (%s)",
  async (address) => {
    server([
      problem(1, "Two Sum", { externalLink: address }),
      problem(2, "LRU Cache", { externalLink: "https://example.com/lru" }),
    ]);
    await openPage();

    expect(
      row("LRU Cache").getByRole("link", { name: "Open problem link" }),
    ).toHaveAttribute("href", "https://example.com/lru");
    expect(row("Two Sum").queryByRole("link")).not.toBeInTheDocument();
  },
);
