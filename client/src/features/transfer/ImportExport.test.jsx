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
const choose = (chosen) =>
  userEvent.upload(screen.getByLabelText(/^File/), chosen);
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

  choose(file("Company,Role title\nAcme,Engineer\n"));
  importFile();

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

  choose(file("x", "jobs.xls"));
  importFile();
  expect(
    screen.getByText(/Old \.xls files are not supported/),
  ).toBeInTheDocument();

  choose(file(`Company,Role title\n${"Acme,Engineer\n".repeat(1001)}`));
  importFile();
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

  userEvent.click(row.getByRole("button", { name: "Delete" }));
  expect(api.sent("DELETE /imports/3")).toHaveLength(0);
  userEvent.click(row.getByRole("button", { name: "Confirm?" }));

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

  userEvent.click(await screen.findByRole("button", { name: "View report" }));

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

  userEvent.click(
    await screen.findByRole("button", { name: "Download applications (CSV)" }),
  );
  await waitFor(() => expect(saved).toEqual(["applications.csv"]));
  userEvent.click(
    screen.getByRole("button", { name: "Download full backup (JSON)" }),
  );

  await waitFor(() =>
    expect(saved).toEqual(["applications.csv", "backup.json"]),
  );
  expect(api.sent("GET /export/applications")[0].query).toEqual({
    format: "csv",
  });
});
