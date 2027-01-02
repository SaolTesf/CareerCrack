// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import {
  captureDownloads,
  download,
  fakeApi,
  openApp,
  page,
  reply,
  signIn,
} from "../../test/flows";

const job = {
  id: 3,
  fileName: "jobs.csv",
  fileFormat: "CSV",
  status: "COMPLETED",
  totalRows: 3,
  importedRows: 1,
  failedRows: 1,
  errorReport: "Row 3: role title is required",
  createdAt: "2026-12-01T10:00:00Z",
};
const file = (text, name = "jobs.csv") =>
  new File([text], name, { type: "text/csv" });
// A browser lets a person pick any file despite the input's accept list, so the
// tests hand the app files outside it too and check what the app itself does.
const choose = (chosen) =>
  userEvent.upload(screen.getByLabelText(/^File/), chosen, {
    applyAccept: false,
  });
const importFile = () =>
  userEvent.click(screen.getByRole("button", { name: "Import file" }));

beforeEach(() => signIn());

it("imports a file and shows what happened to its rows", async () => {
  let jobs = [];
  const api = fakeApi({
    "GET /imports": () => page(jobs),
    "POST /imports": () => {
      jobs = [job];
      return reply(201, job);
    },
  });
  openApp("/import-export");
  expect(await screen.findByText("No imports yet")).toBeInTheDocument();

  await choose(file("Company,Role title\nAcme,Engineer\n"));
  await importFile();

  const result = (
    await screen.findByRole("heading", { name: "Import complete" })
  ).parentElement;
  expect(result).toHaveTextContent(/1 imported/);
  expect(result).toHaveTextContent(/1 skipped/);
  expect(result).toHaveTextContent(/1 failed/);
  expect(
    within(result).getByText("Row 3: role title is required"),
  ).toBeInTheDocument();
  expect(
    await screen.findByRole("cell", { name: "jobs.csv" }),
  ).toBeInTheDocument();
  const { body } = api.sent("POST /imports")[0];
  expect(body.get("file").name).toBe("jobs.csv");
  expect(body.get("skipDuplicates")).toBe("true");
});

it("refuses old Excel files and oversized sheets without sending them", async () => {
  const api = fakeApi({ "GET /imports": page([]) });
  openApp("/import-export");
  await screen.findByText("No imports yet");

  await choose(file("x", "jobs.xls"));
  await importFile();
  expect(
    screen.getByText(/Old \.xls files are not supported/),
  ).toBeInTheDocument();

  await choose(file(`Company,Role title\n${"Acme,Engineer\n".repeat(1001)}`));
  await importFile();
  expect(await screen.findByText(/more than 1000 rows/)).toBeInTheDocument();
  expect(api.sent("POST /imports")).toHaveLength(0);
});

it("undoes an import after a second click and a confirmation", async () => {
  let jobs = [job];
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  const api = fakeApi({
    "GET /imports": () => page(jobs),
    "DELETE /imports/3": () => {
      jobs = [];
      return { deletedApplications: 1 };
    },
  });
  openApp("/import-export");
  const row = within(
    (await screen.findByRole("cell", { name: "jobs.csv" })).closest("tr"),
  );

  await userEvent.click(row.getByRole("button", { name: "Delete" }));
  expect(api.sent("DELETE /imports/3")).toHaveLength(0);
  await userEvent.click(row.getByRole("button", { name: "Confirm?" }));

  expect(
    await screen.findByText("Undo complete. 1 applications deleted."),
  ).toBeInTheDocument();
  expect(await screen.findByText("No imports yet")).toBeInTheDocument();
  expect(confirm).toHaveBeenCalledWith(
    expect.stringContaining("deletes all 1 applications"),
  );
});

it("opens the report of an earlier import", async () => {
  fakeApi({ "GET /imports": page([job]), "GET /imports/3": job });
  openApp("/import-export");

  await userEvent.click(
    await screen.findByRole("button", { name: "View report" }),
  );

  const report = await screen.findByRole("dialog", {
    name: "Import report — jobs.csv",
  });
  expect(
    within(report).getByText("Row 3: role title is required"),
  ).toBeInTheDocument();
});

it("downloads the applications and a backup", async () => {
  const saved = captureDownloads();
  const api = fakeApi({
    "GET /imports": page([]),
    "GET /export/applications": download("applications.csv"),
    "GET /export/backup": download("backup.json"),
  });
  openApp("/import-export");

  await userEvent.click(
    await screen.findByRole("button", { name: "Download applications (CSV)" }),
  );
  await waitFor(() => expect(saved).toEqual(["applications.csv"]));
  await userEvent.click(
    screen.getByRole("button", { name: "Download full backup (JSON)" }),
  );

  await waitFor(() =>
    expect(saved).toEqual(["applications.csv", "backup.json"]),
  );
  expect(api.sent("GET /export/applications")[0].query).toEqual({
    format: "csv",
  });
});

const rows = (count, row) => `Company,Role title\n${row.repeat(count)}`;

it("counts a line break inside quotes as part of its row", async () => {
  const api = fakeApi({
    "GET /imports": page([]),
    "POST /imports": reply(201, job),
  });
  openApp("/import-export");
  await screen.findByText("No imports yet");

  // 601 rows on 1201 lines
  await choose(file(rows(600, 'Acme,"A ""great""\nrole"\n')));
  await importFile();

  await waitFor(() => expect(api.sent("POST /imports")).toHaveLength(1));
});

it.each([
  ["no file is chosen", null, "Choose a CSV or XLSX file."],
  [
    "the file is over 10 MB",
    new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.xlsx"),
    "The file is too large (limit 10 MB).",
  ],
])("sends nothing when %s", async (_, chosen, message) => {
  const api = fakeApi({ "GET /imports": page([]) });
  openApp("/import-export");
  await screen.findByText("No imports yet");

  if (chosen) await choose(chosen);
  await importFile();

  expect(screen.getByText(message)).toBeInTheDocument();
  expect(api.sent("POST /imports")).toHaveLength(0);
});

it("imports duplicates too when told to", async () => {
  const api = fakeApi({
    "GET /imports": page([]),
    "POST /imports": reply(201, job),
  });
  openApp("/import-export");
  await screen.findByText("No imports yet");

  await choose(file("Company,Role title\nAcme,Engineer\n"));
  await userEvent.click(
    screen.getByRole("checkbox", { name: "Skip duplicates" }),
  );
  await importFile();

  await waitFor(() => expect(api.sent("POST /imports")).toHaveLength(1));
  expect(api.sent("POST /imports")[0].body.get("skipDuplicates")).toBe("false");
});

it.each([
  [
    "next to the field",
    {
      message: "One or more fields are invalid",
      fieldErrors: { file: "The header row is missing" },
    },
    "The header row is missing",
  ],
  ["above the page", { message: "Not a spreadsheet" }, "Not a spreadsheet"],
])("says %s why a file was refused", async (_, body, message) => {
  fakeApi({ "GET /imports": page([]), "POST /imports": reply(400, body) });
  openApp("/import-export");
  await screen.findByText("No imports yet");

  await choose(file("Company,Role title\nAcme,Engineer\n"));
  await importFile();

  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Import complete" }),
  ).not.toBeInTheDocument();
});

it.each([
  ["the history", "GET /imports", null],
  ["a report", "GET /imports/3", "View report"],
  ["a template", "GET /imports/template", "CSV template"],
  ["an export", "GET /export/applications", "Download applications (CSV)"],
])("says when %s cannot be had", async (_, route, button) => {
  fakeApi({
    "GET /imports": page([job]),
    [route]: reply(500, { message: "Down" }),
  });
  openApp("/import-export");

  if (button)
    await userEvent.click(await screen.findByRole("button", { name: button }));

  expect(await screen.findByText("Down")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("says when an import cannot be undone", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fakeApi({
    "GET /imports": page([job]),
    "DELETE /imports/3": reply(500, { message: "Down" }),
  });
  openApp("/import-export");
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await userEvent.click(screen.getByRole("button", { name: "Confirm?" }));

  expect(await screen.findByText("Down")).toBeInTheDocument();
  expect(screen.queryByText(/^Undo complete/)).not.toBeInTheDocument();
});

it("asks for the next page of the history", async () => {
  const api = fakeApi({
    "GET /imports": {
      content: [job],
      number: 0,
      size: 20,
      totalElements: 25,
      totalPages: 2,
      first: true,
      last: false,
    },
  });
  openApp("/import-export");
  await screen.findByText("25 results");

  await userEvent.click(screen.getByRole("button", { name: "Next" }));

  await waitFor(() => expect(api.sent("GET /imports")).toHaveLength(2));
  expect(api.sent("GET /imports")[1].query).toEqual({ page: "1", size: "20" });
});

it("downloads a template in the chosen format", async () => {
  const saved = captureDownloads();
  const api = fakeApi({
    "GET /imports": page([]),
    "GET /imports/template": download("template.xlsx"),
  });
  openApp("/import-export");

  await userEvent.click(
    await screen.findByRole("button", { name: "Excel template" }),
  );

  await waitFor(() => expect(saved).toEqual(["template.xlsx"]));
  expect(api.sent("GET /imports/template")[0].query).toEqual({
    format: "xlsx",
  });
});
