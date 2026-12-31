// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { useAuth } from "../features/auth/AuthContext";
import { FrontPage } from "./FrontPage";

vi.mock("../features/auth/AuthContext", () => ({ useAuth: vi.fn() }));

afterEach(cleanup);

// Without this, signed-in visitors would see the landing page flash by.
it("stays blank until it knows whether the visitor is signed in", () => {
  useAuth.mockReturnValue({ loading: true, isAuthenticated: false });
  const { container } = render(<FrontPage />, { wrapper: MemoryRouter });

  expect(container).toBeEmptyDOMElement();
});
