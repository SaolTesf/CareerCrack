// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import {
  captureDownloads,
  download,
  fakeApi,
  held,
  openApp,
  reply,
  signIn,
} from "../../test/flows";

const resume = (id, version) => ({
  id,
  docType: "RESUME",
  name: "Backend resume",
  version,
  fileName: `resume-v${version}.pdf`,
  contentType: "application/pdf",
  fileSize: 2048,
  notes: null,
  createdAt: "2026-12-01T10:00:00Z",
});
const pdf = (name) => new File(["%PDF-1.7"], name, { type: "application/pdf" });
// A browser lets a person pick any file despite the input's accept list, so the
// tests hand the app files outside it too and check what the app itself does.
const choose = (file) =>
  userEvent.upload(screen.getByLabelText(/^File/), file, {
    applyAccept: false,
  });
const nameField = () => screen.getByPlaceholderText("e.g. Backend resume");
const upload = () =>
  userEvent.click(screen.getByRole("button", { name: "Upload document" }));

beforeEach(() => signIn());

it("uploads a file as the next version of a document", async () => {
  let documents = [resume(1, 1)];
  const api = fakeApi({
    "GET /documents": () => documents,
    "POST /documents": () => {
      documents = [resume(2, 2), ...documents];
      return reply(201, documents[0]);
    },
  });
  openApp("/documents");
  expect(await screen.findByText("1 version")).toBeInTheDocument();

  await choose(pdf("resume-v2.pdf"));
  await userEvent.type(nameField(), "Backend resume");
  expect(screen.getByText("This will be version 2.")).toBeInTheDocument();
  await userEvent.type(
    screen.getByPlaceholderText("What changed in this version?"),
    "New projects",
  );
  await upload();

  expect(await screen.findByText("2 versions")).toBeInTheDocument();
  const { body } = api.sent("POST /documents")[0];
  expect(body.get("file").name).toBe("resume-v2.pdf");
  expect(body.get("docType")).toBe("RESUME");
  expect(body.get("name")).toBe("Backend resume");
  expect(body.get("notes")).toBe("New projects");
  expect(nameField()).toHaveValue("");
});

it("refuses a file that is not a PDF or a Word document without sending it", async () => {
  const api = fakeApi({ "GET /documents": [] });
  openApp("/documents");
  await screen.findByText("No resumes uploaded");

  await choose(new File(["MZ"], "resume.exe"));
  await userEvent.type(nameField(), "Backend resume");
  await upload();

  expect(
    screen.getByText("Only PDF, DOC and DOCX files are supported."),
  ).toBeInTheDocument();
  expect(api.sent("POST /documents")).toHaveLength(0);
});

it("shows the server's reason when an upload is refused", async () => {
  fakeApi({
    "GET /documents": [],
    "POST /documents": reply(409, {
      message: "You have reached the limit of 10 documents.",
    }),
  });
  openApp("/documents");
  await screen.findByText("No resumes uploaded");

  await choose(pdf("resume.pdf"));
  await userEvent.type(nameField(), "Backend resume");
  await upload();

  expect(
    await screen.findByText("You have reached the limit of 10 documents."),
  ).toBeInTheDocument();
});

it("downloads a version under the name the server gives it", async () => {
  const saved = captureDownloads();
  fakeApi({
    "GET /documents": [resume(1, 1)],
    "GET /documents/1/download": download("Ada resume.pdf"),
  });
  openApp("/documents");

  await userEvent.click(
    await screen.findByRole("button", { name: /^Backend resume/ }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Download" }));

  await waitFor(() => expect(saved).toEqual(["Ada resume.pdf"]));
});

// opens the one group of versions there is
const openGroup = async () =>
  userEvent.click(
    await screen.findByRole("button", { name: /^Backend resume/ }),
  );

it("lists the versions of a document with the newest first", async () => {
  fakeApi({ "GET /documents": [resume(1, 1), resume(2, 2)] });
  openApp("/documents");
  await openGroup();

  expect(
    screen.getAllByText(/^Version \d$/).map((item) => item.textContent),
  ).toEqual(["Version 2", "Version 1"]);
});

it.each([
  ["no file is chosen", null, "Backend resume", "Select a file to upload."],
  [
    "the file is over 10 MB",
    new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.pdf"),
    "Backend resume",
    "The file is too large (limit 10 MB).",
  ],
  ["the name is blank", pdf("resume.pdf"), "   ", "Document name is required."],
])("sends nothing when %s", async (_, file, name, message) => {
  const api = fakeApi({ "GET /documents": [] });
  openApp("/documents");
  await screen.findByText("No resumes uploaded");

  if (file) await choose(file);
  await userEvent.type(nameField(), name);
  await upload();

  expect(screen.getByText(message)).toBeInTheDocument();
  expect(api.sent("POST /documents")).toHaveLength(0);
});

it("says next to the field why the server refused an upload", async () => {
  fakeApi({
    "GET /documents": [],
    "POST /documents": reply(400, {
      message: "One or more fields are invalid",
      fieldErrors: { name: "The name is too long" },
    }),
  });
  openApp("/documents");
  await screen.findByText("No resumes uploaded");

  await choose(pdf("resume.pdf"));
  await userEvent.type(nameField(), "Backend resume");
  await upload();

  expect(await screen.findByText("The name is too long")).toBeInTheDocument();
  expect(
    screen.queryByText("One or more fields are invalid"),
  ).not.toBeInTheDocument();
});

it("renames a version and changes its notes", async () => {
  let documents = [resume(1, 1)];
  const api = fakeApi({
    "GET /documents": () => documents,
    "PUT /documents/1": ({ body }) => {
      documents = [{ ...documents[0], ...body }];
      return documents[0];
    },
  });
  openApp("/documents");
  await openGroup();
  await userEvent.click(screen.getByRole("button", { name: "Edit" }));

  const form = within(
    screen.getByRole("dialog", { name: "Edit document details" }),
  );
  await userEvent.clear(form.getByLabelText("Name"));
  await userEvent.type(form.getByLabelText("Name"), "  Platform resume ");
  await userEvent.click(form.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Platform resume")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(api.sent("PUT /documents/1")[0].body).toEqual({
    name: "Platform resume",
    notes: null,
  });
});

it("keeps the edit form open and says why a change was refused", async () => {
  fakeApi({
    "GET /documents": [resume(1, 1)],
    "PUT /documents/1": reply(400, {
      message: "One or more fields are invalid",
      fieldErrors: { notes: "The notes are too long" },
    }),
  });
  openApp("/documents");
  await openGroup();
  await userEvent.click(screen.getByRole("button", { name: "Edit" }));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("The notes are too long")).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

it("deletes a version after asking twice", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  let documents = [resume(1, 1)];
  const api = fakeApi({
    "GET /documents": () => documents,
    "DELETE /documents/1": () => {
      documents = [];
      return reply(204);
    },
  });
  openApp("/documents");
  await openGroup();

  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await userEvent.click(screen.getByRole("button", { name: "Confirm?" }));

  expect(await screen.findByText("No resumes uploaded")).toBeInTheDocument();
  expect(api.sent("DELETE /documents/1")).toHaveLength(1);
});

it.each([
  ["the list", { "GET /documents": reply(500, { message: "Down" }) }, false],
  [
    "a download",
    {
      "GET /documents": [resume(1, 1)],
      "GET /documents/1/download": reply(500, { message: "Down" }),
    },
    true,
  ],
])("says when %s fails", async (_, routes, downloads) => {
  fakeApi(routes);
  openApp("/documents");
  if (downloads) {
    await openGroup();
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
  }

  expect(await screen.findByText("Down")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "×" }));
  expect(screen.queryByText("Down")).not.toBeInTheDocument();
});

// the server keeps at most 10 versions for one account
it.each([
  [9, false],
  [10, true],
])("stops uploads at the server's limit (%i kept)", async (count, full) => {
  fakeApi({
    "GET /documents": Array.from({ length: count }, (_, i) =>
      resume(i + 1, i + 1),
    ),
  });
  openApp("/documents");
  await screen.findByText(`${count} versions`);

  if (full) {
    expect(
      screen.getByRole("button", { name: "Document limit reached" }),
    ).toBeDisabled();
    expect(
      screen.getByText("You have reached the 10 document limit."),
    ).toBeInTheDocument();
  } else
    expect(
      screen.getByRole("button", { name: "Upload document" }),
    ).toBeEnabled();
});

it("shows a file uploaded while the list was still loading", async () => {
  const first = held();
  let documents = [];
  let asked = 0;
  fakeApi({
    "GET /documents": () => (asked++ ? documents : first.promise),
    "POST /documents": () => {
      documents = [resume(1, 1)];
      return reply(201, documents[0]);
    },
  });
  openApp("/documents");
  await screen.findByRole("button", { name: "Upload document" });

  await choose(pdf("resume-v1.pdf"));
  await userEvent.type(nameField(), "Backend resume");
  await upload();
  await waitFor(() => expect(nameField()).toHaveValue(""));
  // the answer to the first request was made before the upload
  first.release([]);

  expect(await screen.findByText("1 version")).toBeInTheDocument();
});
