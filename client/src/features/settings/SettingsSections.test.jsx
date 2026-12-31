// @vitest-environment jsdom
// The parts of the settings page, against a fake server.
import "@testing-library/jest-dom/vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import {
  captureDownloads,
  fakeApi,
  openApp,
  reply,
  sam,
  signIn,
  wait,
} from "../../test/flows";

const input = (name) => screen.getByLabelText(name, { selector: "input" });
const button = (name) => screen.getByRole("button", { name });
const settingsLoaded = () => screen.findByLabelText("First name");
const openSettings = async (routes) => {
  const api = fakeApi({ "GET /users/1": sam, ...routes });
  openApp("/settings");
  await settingsLoaded();
  return api;
};
const retype = (field, text) => {
  userEvent.clear(field);
  userEvent.type(field, text);
};
const TAKEN = "That email is already in use";
const checkOf = (name) => `GET /users/email-check/${name}%40example.com`;
const slow = { timeout: 2000 };

beforeEach(() => signIn());

it("offers to load the profile again when it cannot be read", async () => {
  let tries = 0;
  const api = fakeApi({
    "GET /users/1": () => (tries++ ? sam : reply(500, { message: "Down" })),
  });
  openApp("/settings");

  expect(await screen.findByText("Down")).toBeInTheDocument();
  userEvent.click(button("Try again"));

  expect(await settingsLoaded()).toHaveValue("Sam");
  expect(api.sent("GET /users/1")).toHaveLength(2);
});

it("asks whether a new email is taken once the typing stops", async () => {
  const api = await openSettings({
    [checkOf("taken")]: true,
    [checkOf("free")]: false,
  });

  retype(input(/^Email/), "taken@example.com");
  expect(await screen.findByText(TAKEN, {}, slow)).toBeInTheDocument();
  expect(button("Save")).toBeDisabled();

  retype(input(/^Email/), "free@example.com");
  expect(screen.queryByText(TAKEN)).not.toBeInTheDocument();
  await waitFor(() => expect(api.sent(checkOf("free"))).toHaveLength(1), slow);
  await waitFor(() => expect(button("Save")).toBeEnabled());
  expect(api.sent(checkOf("taken"))).toHaveLength(1);
});

it("asks nothing about the email it already has, or half of one", async () => {
  // a request the fake server was not told about fails the test
  await openSettings({});

  retype(input(/^Email/), "SAM@example.com");
  await wait(600);
  retype(input(/^Email/), "sam@");
  await wait(600);

  expect(input(/^Email/)).toHaveAttribute("aria-invalid", "true");
  expect(button("Save")).toBeDisabled();
});

it("says when the email cannot be checked, and leaves saving to the server", async () => {
  await openSettings({
    [checkOf("new")]: reply(500, { message: "Cannot check now" }),
  });

  retype(input(/^Email/), "new@example.com");

  expect(
    await screen.findByText("Cannot check now", {}, slow),
  ).toBeInTheDocument();
  expect(button("Save")).toBeEnabled();
});

it("shows what the server refuses about a profile, and can start over", async () => {
  await openSettings({
    "PUT /users/1": reply(400, {
      message: "Validation failed",
      fieldErrors: { lastName: "No such family" },
    }),
  });

  retype(input(/^Last name/), "Nobody");
  userEvent.click(button("Save"));

  expect(await screen.findByText("No such family")).toBeInTheDocument();
  expect(input(/^Last name/)).toHaveValue("Nobody");
  userEvent.click(button("Reset"));
  expect(input(/^Last name/)).toHaveValue("Doe");
  expect(screen.queryByText("No such family")).not.toBeInTheDocument();
  expect(button("Save")).toBeDisabled();
});

it("says in a message why a profile was not saved", async () => {
  await openSettings({
    "PUT /users/1": reply(500, { message: "Could not save the profile" }),
  });

  retype(input(/^First name/), "Samantha");
  userEvent.click(button("Save"));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not save the profile",
  );
  expect(input(/^First name/)).toHaveValue("Samantha");
});

const fillPasswords = (current, next, again = next) => {
  retype(input(/^Current password/), current);
  retype(input(/^New password/), next);
  retype(input(/^Confirm new password/), again);
};

it("shows why a password was not changed, and empties the fields", async () => {
  let answer = reply(400, {
    message: "Validation failed",
    fieldErrors: { currentPassword: "That is not your password" },
  });
  await openSettings({ "PUT /users/me/password": () => answer });

  fillPasswords("old-password", "short");
  expect(button("Change password")).toBeDisabled();
  fillPasswords("old-password", "brand-new-password", "something-else");
  expect(button("Change password")).toBeDisabled();

  fillPasswords("wrong-password", "brand-new-password");
  userEvent.click(button("Change password"));
  expect(
    await screen.findByText("That is not your password"),
  ).toBeInTheDocument();
  expect(input(/^Current password/)).toHaveValue("");
  expect(input(/^New password/)).toHaveValue("");

  answer = reply(500, { message: "Try later" });
  fillPasswords("old-password", "brand-new-password");
  userEvent.click(button("Change password"));
  expect(await screen.findByText("Try later")).toBeInTheDocument();
  expect(input(/^Confirm new password/)).toHaveValue("");
});

it("goes back to the password heading after a change, and can show what is typed", async () => {
  await openSettings({ "PUT /users/me/password": { token: "new-token" } });

  expect(input(/^Current password/)).toHaveAttribute("type", "password");
  userEvent.click(button("Show current password"));
  expect(input(/^Current password/)).toHaveAttribute("type", "text");

  fillPasswords("old-password", "brand-new-password");
  userEvent.click(button("Change password"));

  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Password" })).toHaveFocus(),
  );
});

it("keeps a preference and says so", async () => {
  await openSettings({});

  userEvent.selectOptions(
    screen.getByRole("combobox", { name: /^Rows per page/ }),
    "100",
  );

  expect(screen.getByText("Saved")).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: /^Rows per page/ })).toHaveValue(
    "100",
  );
  expect(
    JSON.parse(localStorage.getItem("careercrack.prefs.1")).rowsPerPage,
  ).toBe(100);
});

it.each([
  ["Applications (CSV)", "csv"],
  ["Applications (Excel)", "xlsx"],
])("downloads the applications: %s", async (name, format) => {
  const saved = captureDownloads();
  const api = await openSettings({
    // a file with no name of its own
    "GET /export/applications": reply(200, "file"),
  });

  userEvent.click(button(name));

  await waitFor(() => expect(saved).toEqual([`applications.${format}`]));
  expect(api.sent("GET /export/applications")[0].query).toEqual({ format });
});

it("says why an export failed", async () => {
  await openSettings({
    "GET /export/applications": reply(500, { message: "Export is down" }),
    "GET /export/backup": reply(500, { message: "No backup today" }),
  });

  userEvent.click(button("Applications (CSV)"));
  expect(await screen.findByText("Export is down")).toBeInTheDocument();
  userEvent.click(button("Full backup (JSON)"));
  expect(await screen.findByText("No backup today")).toBeInTheDocument();
});

const openDelete = () => {
  userEvent.click(button("Delete my account"));
  return within(screen.getByRole("dialog", { name: "Delete your account?" }));
};
const passwordIn = (dialog) => dialog.getByLabelText(/^Your password/);
const confirmDelete = (dialog, password = "my-password") => {
  userEvent.type(dialog.getByRole("textbox"), "sam");
  userEvent.type(passwordIn(dialog), password);
  userEvent.click(dialog.getByRole("button", { name: "Delete" }));
};

it("keeps focus in the delete dialog, and gives it back on cancel", async () => {
  await openSettings({});

  const dialog = openDelete();
  expect(dialog.getByRole("textbox")).toHaveFocus();
  userEvent.type(dialog.getByRole("textbox"), "sam");
  userEvent.type(passwordIn(dialog), "my-password");
  // Delete is the last control in the dialog, so Tab wraps to the first
  dialog.getByRole("button", { name: "Delete" }).focus();
  userEvent.tab();
  expect(screen.getByRole("dialog")).toContainElement(document.activeElement);

  userEvent.click(dialog.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(button("Delete my account")).toHaveFocus();
  const reopened = openDelete();
  expect(reopened.getByRole("textbox")).toHaveValue("");
  expect(passwordIn(reopened)).toHaveValue("");
});

it("keeps the dialog open when the account cannot be deleted", async () => {
  await openSettings({
    "POST /users/me/delete": reply(500, { message: "Not now" }),
  });
  const dialog = openDelete();

  confirmDelete(dialog);

  expect(await dialog.findByText("Not now")).toBeInTheDocument();
  // what was typed as the password is not kept, so it is typed again
  expect(passwordIn(dialog)).toHaveValue("");
  userEvent.type(passwordIn(dialog), "my-password");
  expect(dialog.getByRole("button", { name: "Delete" })).toBeEnabled();
});

it("asks for the password before the account can be deleted", async () => {
  const api = await openSettings({
    "POST /users/me/delete": reply(204),
    "POST /auth/logout": reply(204),
  });
  const dialog = openDelete();

  userEvent.type(dialog.getByRole("textbox"), "sam");
  expect(passwordIn(dialog)).toHaveAttribute("type", "password");
  expect(dialog.getByRole("button", { name: "Delete" })).toBeDisabled();
  userEvent.type(passwordIn(dialog), "my-password");
  userEvent.click(dialog.getByRole("button", { name: "Delete" }));

  await screen.findByText("Your account was deleted");
  expect(api.sent("POST /users/me/delete")[0].body).toEqual({
    password: "my-password",
  });
});

it("says that the password is wrong, and stays signed in", async () => {
  await openSettings({
    "POST /users/me/delete": reply(400, {
      message: "Password is incorrect",
      fieldErrors: { password: "Password is incorrect" },
    }),
  });
  const dialog = openDelete();

  confirmDelete(dialog, "not-my-password");

  expect(await dialog.findByText("Password is incorrect")).toBeInTheDocument();
  expect(dialog.getAllByRole("alert")).toHaveLength(1);
  expect(passwordIn(dialog)).toHaveValue("");
  expect(dialog.getByRole("textbox")).toHaveValue("sam");
  expect(localStorage.getItem("authToken")).not.toBeNull();
});

it("clears what this device kept about a deleted account", async () => {
  localStorage.setItem("careercrack.prefs.1", "{}");
  localStorage.setItem("careercrack.prefs.2", "{}");
  await openSettings({
    "POST /users/me/delete": reply(204),
    "POST /auth/logout": reply(204),
  });
  const dialog = openDelete();

  confirmDelete(dialog);

  await screen.findByText("Your account was deleted");
  expect(localStorage.getItem("careercrack.prefs.1")).toBeNull();
  expect(localStorage.getItem("careercrack.prefs.2")).toBe("{}");
});

it("logs out from the session section", async () => {
  await openSettings({ "POST /auth/logout": reply(204) });

  userEvent.click(
    within(screen.getByRole("region", { name: "Session" })).getByRole(
      "button",
      { name: "Log out" },
    ),
  );

  await waitFor(() => expect(window.location.pathname).toBe("/login"));
  expect(localStorage.getItem("authToken")).toBeNull();
});
