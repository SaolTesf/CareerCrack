// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AuthProvider } from "./AuthContext";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

// ending the login on the server here would also sign out a device that holds a good token
it("only clears this browser when the server refuses the token", () => {
  localStorage.setItem("authToken", "stale-token");
  localStorage.setItem("user", JSON.stringify({ id: 1 }));
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(
    <MemoryRouter>
      <AuthProvider>
        <p>page</p>
      </AuthProvider>
    </MemoryRouter>,
  );

  act(() => {
    window.dispatchEvent(new Event("auth:unauthorized"));
  });

  expect(localStorage.getItem("authToken")).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
