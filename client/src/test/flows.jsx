// Shared by the flow tests: the whole app is rendered and only fetch is replaced.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, vi } from "vitest";
import App from "../app/App";

export const sam = {
  id: 1,
  firstName: "Sam",
  lastName: "Doe",
  username: "sam",
  email: "sam@example.com",
};

// apiClient puts this in front of every path, whatever it is set to. Either name, as the variable may be renamed
const BASE_URL = String(
  import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_KEY,
);

// requests a test made without saying how to answer them
let unexpected = [];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  const missed = unexpected;
  unexpected = [];
  expect(missed).toEqual([]);
});

class Reply {
  constructor(status, body, headers = {}) {
    Object.assign(this, { status, body, headers });
  }

  toResponse() {
    const plain = this.body === undefined || typeof this.body === "string";
    return new Response(
      plain ? (this.body ?? null) : JSON.stringify(this.body),
      { status: this.status, headers: this.headers },
    );
  }
}

export const reply = (status, body, headers) =>
  new Reply(status, body, headers);

export const download = (filename) =>
  reply(200, "file", {
    "Content-Disposition": `attachment; filename="${filename}"`,
  });

export const page = (content) => ({
  content,
  number: 0,
  size: 20,
  totalElements: content.length,
  totalPages: content.length ? 1 : 0,
  first: true,
  last: true,
});

/**
 * Routes look like { "GET /applications": answer }. An answer is a body, a
 * reply(), or a function of the request that returns either, or a promise.
 */
export const fakeApi = (routes) => {
  const requests = [];
  vi.stubGlobal("fetch", async (input, config = {}) => {
    const url = new URL(String(input).replace(BASE_URL, ""), "http://api.test");
    const request = {
      method: config.method || "GET",
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      headers: config.headers || {},
      body:
        typeof config.body === "string" ? JSON.parse(config.body) : config.body,
    };
    requests.push(request);
    const route = `${request.method} ${request.path}`;
    if (!Object.hasOwn(routes, route)) {
      unexpected.push(route);
      return reply(404, { message: "Not part of this test" }).toResponse();
    }
    let answer = routes[route];
    if (typeof answer === "function") answer = answer(request);
    answer = await answer;
    return (answer instanceof Reply ? answer : reply(200, answer)).toResponse();
  });
  return {
    sent: (route) => requests.filter((r) => `${r.method} ${r.path}` === route),
  };
};

export const signIn = (user = sam, token = "token") => {
  localStorage.setItem("authToken", token);
  localStorage.setItem("user", JSON.stringify(user));
};

export const openApp = (path) => {
  window.history.pushState({}, "", path);
  render(<App />);
};

// a promise the test settles when it chooses to
export const held = () => {
  let release;
  const promise = new Promise((resolve) => {
    release = resolve;
  });
  return { promise, release };
};

export const wait = (ms) =>
  act(() => new Promise((resolve) => setTimeout(resolve, ms)));

// jsdom cannot save files, so this keeps the names of the downloads instead
export const captureDownloads = () => {
  const names = [];
  URL.createObjectURL = () => "blob:test";
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    function () {
      names.push(this.download);
    },
  );
  return names;
};
