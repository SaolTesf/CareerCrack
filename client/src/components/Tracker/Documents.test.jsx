// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import {
  captureDownloads,
  download,
  fakeApi,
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
const choose = (file) => userEvent.upload(screen.getByLabelText(/^File/), file);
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

  choose(pdf("resume-v2.pdf"));
  userEvent.type(nameField(), "Backend resume");
  expect(screen.getByText("This will be version 2.")).toBeInTheDocument();
  userEvent.type(
    screen.getByPlaceholderText("What changed in this version?"),
    "New projects",
  );
  upload();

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

  choose(new File(["MZ"], "resume.exe"));
  userEvent.type(nameField(), "Backend resume");
  upload();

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

  choose(pdf("resume.pdf"));
  userEvent.type(nameField(), "Backend resume");
  upload();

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

  userEvent.click(
    await screen.findByRole("button", { name: /^Backend resume/ }),
  );
  userEvent.click(screen.getByRole("button", { name: "Download" }));

  await waitFor(() => expect(saved).toEqual(["Ada resume.pdf"]));
});
