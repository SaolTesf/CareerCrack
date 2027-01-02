// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import {
  captureDownloads,
  download,
  fakeApi,
  openApp,
  page,
  reply,
  sam,
  signIn,
} from "../../test/flows";

const input = (name) => screen.getByLabelText(name, { selector: "input" });
const settingsLoaded = () => screen.findByLabelText("First name");

beforeEach(() => signIn());

it("saves changes to the profile", async () => {
  const api = fakeApi({
    "GET /users/1": sam,
    "PUT /users/1": ({ body }) => ({ ...sam, ...body }),
  });
  openApp("/settings");
  const firstName = await settingsLoaded();

  await userEvent.clear(firstName);
  await userEvent.type(firstName, "Samantha");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Profile saved")).toBeInTheDocument();
  expect(api.sent("PUT /users/1")[0].body).toEqual({
    firstName: "Samantha",
    lastName: "Doe",
    email: "sam@example.com",
  });
  expect(JSON.parse(localStorage.getItem("user")).firstName).toBe("Samantha");
  // saving changes the signed-in user, but not who it is, so nothing is reloaded
  expect(api.sent("GET /users/1")).toHaveLength(1);
});

it("changes the password and stays signed in with the new token", async () => {
  const api = fakeApi({
    "GET /users/1": sam,
    "PUT /users/me/password": { token: "new-token" },
  });
  openApp("/settings");
  await settingsLoaded();

  await userEvent.type(input(/^Current password/), "old-password");
  await userEvent.type(input(/^New password/), "brand-new-password");
  await userEvent.type(input(/^Confirm new password/), "brand-new-password");
  await userEvent.click(
    screen.getByRole("button", { name: "Change password" }),
  );

  expect(await screen.findByText("Password changed")).toBeInTheDocument();
  expect(api.sent("PUT /users/me/password")[0].body).toEqual({
    currentPassword: "old-password",
    newPassword: "brand-new-password",
  });
  expect(localStorage.getItem("authToken")).toBe("new-token");
});

it("opens the applications page in the view and page size chosen here", async () => {
  const api = fakeApi({
    "GET /users/1": sam,
    "GET /applications": page([]),
  });
  openApp("/settings");
  await userEvent.selectOptions(
    await screen.findByRole("combobox", { name: /^Default applications view/ }),
    "table",
  );
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: /^Rows per page/ }),
    "50",
  );

  await userEvent.click(screen.getByRole("link", { name: "Applications" }));

  expect(await screen.findByText("No applications found")).toBeInTheDocument();
  expect(api.sent("GET /applications")[0].query.size).toBe("50");
});

it("downloads a backup of the account", async () => {
  const saved = captureDownloads();
  fakeApi({
    "GET /users/1": sam,
    "GET /export/backup": download("careercrack-backup.json"),
  });
  openApp("/settings");

  await userEvent.click(
    await screen.findByRole("button", { name: "Full backup (JSON)" }),
  );

  await waitFor(() => expect(saved).toEqual(["careercrack-backup.json"]));
});

it("deletes the account once the username is typed", async () => {
  const api = fakeApi({
    "GET /users/1": sam,
    "POST /users/me/delete": reply(204),
    "POST /auth/logout": reply(204),
  });
  openApp("/settings");
  await userEvent.click(
    await screen.findByRole("button", { name: "Delete my account" }),
  );
  const dialog = within(
    screen.getByRole("dialog", { name: "Delete your account?" }),
  );
  expect(dialog.getByRole("button", { name: "Delete" })).toBeDisabled();

  await userEvent.type(dialog.getByRole("textbox"), "sam");
  await userEvent.type(dialog.getByLabelText(/^Your password/), "my-password");
  await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

  expect(
    await screen.findByText("Your account was deleted"),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/login");
  expect(localStorage.getItem("authToken")).toBeNull();
  expect(api.sent("POST /users/me/delete")).toHaveLength(1);
});

it("says at the login page that the account could not be deleted", async () => {
  fakeApi({ "GET /users/1": sam, "POST /users/me/delete": reply(401) });
  openApp("/settings");
  await userEvent.click(
    await screen.findByRole("button", { name: "Delete my account" }),
  );
  const dialog = within(
    screen.getByRole("dialog", { name: "Delete your account?" }),
  );

  await userEvent.type(dialog.getByRole("textbox"), "sam");
  await userEvent.type(dialog.getByLabelText(/^Your password/), "my-password");
  await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

  expect(
    await screen.findByText(
      "We couldn't delete the account. Please log in again and retry.",
    ),
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/login");
});
