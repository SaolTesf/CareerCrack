// @vitest-environment jsdom
// Records are named by a number in the address. Anything else is asked of nobody.
import "@testing-library/jest-dom/vitest";
import { screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { fakeApi, openApp, page, signIn, wait } from "../test/flows";

beforeEach(() => signIn());

it("shows no application for an address that does not name one", async () => {
  // a request the fake server was not told about fails the test
  fakeApi({});
  openApp("/applications/latest");

  expect(await screen.findByText("Application not found")).toBeInTheDocument();
});

it("opens no company for an address that does not name one", async () => {
  fakeApi({ "GET /companies": page([]) });
  openApp("/companies?companyId=latest");

  expect(await screen.findByText("No companies yet")).toBeInTheDocument();
  await wait(50);
});
