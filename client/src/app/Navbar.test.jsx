// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import { fakeApi, openApp, signIn } from "../test/flows";
import { Navbar } from "./Navbar";

afterEach(cleanup);

it("marks the section the current page belongs to", () => {
  render(
    <MemoryRouter initialEntries={["/applications/3"]}>
      <Navbar isMinimized={false} setIsMinimized={() => {}} />
    </MemoryRouter>,
  );

  const links = within(screen.getByRole("navigation"));
  expect(links.getByRole("link", { name: "Applications" })).toHaveClass(
    "selected",
  );
  expect(links.getByRole("link", { name: "Home" })).not.toHaveClass("selected");
});

// an address that leads nowhere asks nothing of the server
it("shows next to an unknown address when signed in, and shrinks to its icons", async () => {
  signIn();
  fakeApi({});
  openApp("/nowhere");

  expect(screen.getByRole("link", { name: "Calendar" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "navbar control" }));

  expect(screen.queryByText("Calendar")).not.toBeInTheDocument();
  expect(screen.getByRole("navigation")).toHaveClass("minimized");
});
