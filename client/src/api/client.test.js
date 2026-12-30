import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";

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

// What the rest of the app relies on, whatever the client is written in.
describe("apiClient requests and answers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const answer = (body, init) => {
    const fetch = vi.fn().mockResolvedValue(new Response(body, init));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };
  const storedToken = (token) =>
    vi.stubGlobal("localStorage", { getItem: () => token });
  const sent = (fetch) => fetch.mock.calls[0][1];
  const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;

  it("sends the stored token, and JSON as JSON", async () => {
    storedToken("kept");
    const fetch = answer('{"id":1}');

    await expect(
      apiClient.post("/companies", { name: "Acme" }),
    ).resolves.toEqual({ id: 1 });

    expect(fetch.mock.calls[0][0]).toMatch(/\/companies$/);
    expect(sent(fetch).headers).toEqual({
      "Content-Type": "application/json",
      "X-Time-Zone": zone,
      Authorization: "Bearer kept",
    });
    expect(sent(fetch).body).toBe('{"name":"Acme"}');
  });

  it("sends no token when there is none, or when a request asks for that", async () => {
    storedToken(null);
    const signedOut = answer("{}");
    await apiClient.get("/problems");
    expect(sent(signedOut).headers).not.toHaveProperty("Authorization");

    storedToken("kept");
    const login = answer("{}");
    await apiClient.post("/auth/login", {}, { skipAuth: true });
    expect(sent(login).headers).not.toHaveProperty("Authorization");
  });

  it("names the user's time zone, so that the server dates things by their day", async () => {
    storedToken(null);
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "Pacific/Auckland",
    });
    const fetch = answer("{}");

    await apiClient.patch("/applications/1/status", { status: "APPLIED" });

    expect(sent(fetch).headers["X-Time-Zone"]).toBe("Pacific/Auckland");
  });

  it("lets the browser name the type of a form", async () => {
    storedToken(null);
    const fetch = answer("{}");
    const form = new FormData();

    await apiClient.postForm("/documents", form, {
      headers: { "Content-Type": "application/json" },
    });

    expect(sent(fetch).body).toBe(form);
    expect(sent(fetch).headers).toEqual({ "X-Time-Zone": zone });
  });

  it("answers with null for no content and for an empty body", async () => {
    storedToken(null);
    answer(null, { status: 204 });
    await expect(apiClient.delete("/companies/1")).resolves.toBeNull();
    answer("");
    await expect(apiClient.get("/companies")).resolves.toBeNull();
  });

  it("hands over text that is not JSON as it is", async () => {
    storedToken(null);
    answer("plain words");
    await expect(apiClient.get("/anything")).resolves.toBe("plain words");
  });

  it.each([
    ['attachment; filename="backup.json"', "backup.json"],
    ["attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf", "résumé.pdf"],
    ["attachment; filename*=UTF-8''100%zz.pdf", "100%zz.pdf"],
    [null, null],
  ])("names a download from %s", async (disposition, filename) => {
    storedToken(null);
    answer("data", {
      headers: disposition ? { "Content-Disposition": disposition } : {},
    });

    const file = await apiClient.getBlob("/export");

    expect(file.filename).toBe(filename);
    await expect(file.blob.text()).resolves.toBe("data");
  });

  it.each([
    [500, "Something went wrong. Please try again."],
    [413, "The file is too large (limit 10 MB)."],
    [418, "Something went wrong."],
  ])(
    "has its own words for a %s without a message",
    async (status, message) => {
      storedToken(null);
      answer("not json", { status });

      await expect(apiClient.get("/anything")).rejects.toMatchObject({
        message,
        status,
        fieldErrors: null,
      });
    },
  );
});
