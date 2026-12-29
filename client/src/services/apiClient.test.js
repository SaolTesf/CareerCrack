import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./apiClient";

describe("apiClient error responses", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("preserves the server conflict message and field errors", async () => {
    vi.stubGlobal("localStorage", { getItem: () => null });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        statusText: "Conflict",
        text: async () =>
          JSON.stringify({
            status: 409,
            error: "Conflict",
            message: "Email is already in use",
            fieldErrors: { email: "Email is already in use" },
          }),
      }),
    );

    await expect(apiClient.get("/profile")).rejects.toMatchObject({
      message: "Email is already in use",
      status: 409,
      fieldErrors: { email: "Email is already in use" },
    });
  });

  it("prefers the server message over the generic payload-size fallback", async () => {
    vi.stubGlobal("localStorage", { getItem: () => null });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 413,
        statusText: "Payload Too Large",
        text: async () =>
          JSON.stringify({
            message: "Request body exceeds the configured limit",
          }),
      }),
    );

    await expect(apiClient.get("/upload")).rejects.toMatchObject({
      message: "Request body exceeds the configured limit",
      status: 413,
    });
  });

  it("does not sign out over a token that has since been replaced", async () => {
    const dispatchEvent = vi.fn();
    let token = "old-token";
    vi.stubGlobal("window", { dispatchEvent });
    vi.stubGlobal("localStorage", { getItem: () => token });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => {
        // replaced, by a password change, while this request was on its way
        token = "new-token";
        return { ok: false, status: 401, text: async () => "" };
      }),
    );

    await expect(apiClient.get("/companies")).rejects.toMatchObject({
      status: 401,
    });
    expect(dispatchEvent).not.toHaveBeenCalled();

    // the new token being refused does sign out
    await expect(apiClient.get("/companies")).rejects.toMatchObject({
      status: 401,
    });
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
  });
});
