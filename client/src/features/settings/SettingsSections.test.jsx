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

it("asks nothing about an email while it is typed", async () => {
  // a request the fake server was not told about fails the test
  await openSettings({});

  retype(input(/^Email/), "somebody@example.com");
  await wait(600);
  expect(button("Save")).toBeEnabled();

  retype(input(/^Email/), "sam@");
  expect(input(/^Email/)).toHaveAttribute("aria-invalid", "true");
  expect(button("Save")).toBeDisabled();
});

it("says that the email is taken once the profile is saved", async () => {
  await openSettings({
    "PUT /users/1": reply(409, {
      message: "Email is already in use",
      fieldErrors: { email: "Email is already in use" },
    }),
  });

  retype(input(/^Email/), "taken@example.com");
  userEvent.type(input(/^Your password/), "my-password");
  userEvent.click(button("Save"));

  expect(
    await screen.findByText("Email is already in use"),
  ).toBeInTheDocument();
  expect(input(/^Email/)).toHaveAttribute("aria-invalid", "true");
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

const passwordField = () =>
  screen.queryByLabelText(/^Your password/, { selector: "input" });

it("asks for the password to change the email address, and only then", async () => {
  const api = await openSettings({
    "PUT /users/1": ({ body }) => ({
      ...sam,
      firstName: body.firstName,
      email: body.email,
    }),
  });

  // other capitals are the same address
  retype(input(/^Email/), "SAM@example.com");
  expect(passwordField()).not.toBeInTheDocument();

  retype(input(/^Email/), "new@example.com");
  userEvent.click(button("Save"));
  expect(
    screen.getByText("Enter your password to change your email address"),
  ).toBeInTheDocument();
  expect(api.sent("PUT /users/1")).toHaveLength(0);

  // spaces are part of a password, unlike the other fields
  userEvent.type(passwordField(), " my password ");
  userEvent.click(button("Save"));

  expect(await screen.findByText("Profile saved")).toBeInTheDocument();
  expect(api.sent("PUT /users/1")[0].body).toEqual({
    firstName: "Sam",
    lastName: "Doe",
    email: "new@example.com",
    currentPassword: " my password ",
  });
  expect(passwordField()).not.toBeInTheDocument();
});

it("shows that the password for a new email address was wrong, and empties it", async () => {
  await openSettings({
    "PUT /users/1": reply(400, {
      message: "Current password is incorrect",
      fieldErrors: { currentPassword: "Current password is incorrect" },
    }),
  });

  retype(input(/^Email/), "new@example.com");
  userEvent.type(passwordField(), "wrong-password");
  userEvent.click(button("Save"));

  expect(
    await screen.findByText("Current password is incorrect"),
  ).toBeInTheDocument();
  expect(passwordField()).toHaveValue("");
  expect(passwordField()).toHaveAttribute("aria-invalid", "true");
});

it("does not stay silent when the address was changed somewhere else", async () => {
  // the server's address is no longer the one this page shows, so it asks for the password
  await openSettings({
    "PUT /users/1": reply(400, {
      message: "Enter your password to change your email address",
      fieldErrors: {
        currentPassword: "Enter your password to change your email address",
      },
    }),
  });

  retype(input(/^First name/), "Samantha");
  userEvent.click(button("Save"));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Your email address was changed elsewhere. Reload the page.",
  );
});

it("forgets a typed password when the change of address is undone", async () => {
  await openSettings();

  retype(input(/^Email/), "new@example.com");
  userEvent.type(passwordField(), "my-password");
  userEvent.click(button("Reset"));
  retype(input(/^Email/), "new@example.com");
  expect(passwordField()).toHaveValue("");

  userEvent.type(passwordField(), "my-password");
  retype(input(/^Email/), sam.email);
  expect(passwordField()).not.toBeInTheDocument();
  retype(input(/^Email/), "new@example.com");
  expect(passwordField()).toHaveValue("");
});

it("tells a password manager whose password the profile asks for", async () => {
  await openSettings();

  retype(input(/^Email/), "new@example.com");

  // without it, a browser takes the email box for the username and fills it in
  const username = input(/^Username/);
  expect(username).toHaveAttribute("autocomplete", "username");
  expect(
    username.compareDocumentPosition(passwordField()) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(passwordField()).toHaveAttribute("autocomplete", "current-password");
});

it("says why nothing was sent when the password form is not filled in", async () => {
  // a request the fake server was not told about fails the test
  await openSettings();

  userEvent.click(button("Change password"));

  expect(screen.getByText("Enter your current password")).toBeInTheDocument();
  expect(
    screen.getByText("Password must be at least 8 characters"),
  ).toBeInTheDocument();
  expect(input(/^Current password/)).toHaveAttribute("aria-invalid", "true");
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
  const api = await openSettings({ "PUT /users/me/password": () => answer });

  fillPasswords("old-password", "short");
  userEvent.click(button("Change password"));
  expect(
    screen.getByText("Password must be at least 8 characters"),
  ).toBeInTheDocument();
  fillPasswords("old-password", "brand-new-password", "something-else");
  userEvent.click(button("Change password"));
  expect(screen.getByText("Passwords do not match")).toBeInTheDocument();
  expect(api.sent("PUT /users/me/password")).toHaveLength(0);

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

it("says why a password that is too long cannot be sent", async () => {
  await openSettings();
  const why = () =>
    screen.queryByText(
      "Password can be at most 72 characters, or fewer with accents or emoji",
    );
  retype(input(/^Current password/), "old-password");

  retype(input(/^New password/), "é".repeat(36)); // 72 bytes
  expect(why()).not.toBeInTheDocument();

  userEvent.type(input(/^New password/), "é"); // 74 bytes in 37 characters
  expect(why()).toBeInTheDocument();
  expect(input(/^New password/)).toHaveAttribute("aria-invalid", "true");
  // the reason shows before anything is pressed, and pressing sends nothing
  userEvent.click(button("Change password"));
  expect(why()).toBeInTheDocument();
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

it("tells a password manager whose password the delete dialog asks for", async () => {
  await openSettings();
  const dialog = openDelete();
  const password = passwordIn(dialog);

  // without it, a browser takes the box before the password for the username and fills in the confirmation
  const username = password
    .closest("label")
    .parentElement.querySelector('input[autocomplete="username"]');
  expect(username).toHaveValue(sam.username);
  expect(username).not.toBeVisible();
  expect(
    username.compareDocumentPosition(password) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(dialog.getByRole("textbox")).toHaveFocus();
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
