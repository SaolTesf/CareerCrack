// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { authService } from "./api";
import { userService } from "../settings/api";

const reply = (status, body) => ({
  ok: status < 400,
  status,
  statusText: "",
  text: async () => (body ? JSON.stringify(body) : ""),
});

beforeEach(() => {
  localStorage.setItem("authToken", "the-token");
  localStorage.setItem("user", JSON.stringify({ id: 1 }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("ends the login on the server when logging out", () => {
  const fetch = vi.fn().mockResolvedValue(reply(204));
  vi.stubGlobal("fetch", fetch);

  authService.logout();

  expect(localStorage.getItem("authToken")).toBeNull();
  expect(localStorage.getItem("user")).toBeNull();
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/auth\/logout$/),
    expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ Authorization: "Bearer the-token" }),
    }),
  );
});

it("forgets the login even when the server cannot be reached", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

  authService.logout();

  expect(localStorage.getItem("authToken")).toBeNull();
  // the failed call must not turn into an unhandled error, which would fail the run
  await new Promise((resolve) => setTimeout(resolve));
});

it("sends nothing when nobody is logged in", () => {
  localStorage.clear();
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);

  authService.logout();

  expect(fetch).not.toHaveBeenCalled();
});

it("carries on with the new token after a password change", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(reply(200, { token: "new-token" })),
  );

  await userService.changePassword("old-password", "new-password");

  expect(localStorage.getItem("authToken")).toBe("new-token");
});

it("stores no token when a password change is answered after logging out", async () => {
  let answer;
  vi.stubGlobal(
    "fetch",
    vi.fn((url) =>
      String(url).endsWith("/password")
        ? new Promise((resolve) => (answer = resolve))
        : Promise.resolve(reply(204)),
    ),
  );

  const changing = userService.changePassword("old-password", "new-password");
  authService.logout();
  answer(reply(200, { token: "new-token" }));
  await changing;

  expect(localStorage.getItem("authToken")).toBeNull();
});
