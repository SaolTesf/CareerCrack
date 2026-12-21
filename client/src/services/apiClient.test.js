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
});
