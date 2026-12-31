import { describe, expect, it } from "vitest";
import { errorMessage, errorText } from "./errorText";

describe("errorText", () => {
  it("shows the server message and field errors together", () => {
    expect(
      errorText({
        message: "A request could not be saved",
        fieldErrors: { email: "Email is already in use" },
      }),
    ).toBe("A request could not be saved; email: Email is already in use");
  });
});

// the tracker pages show what the server said, without the field messages the forms show
describe("errorMessage", () => {
  it("shows the server message alone", () => {
    expect(
      errorMessage({
        message: "A request could not be saved",
        fieldErrors: { email: "Email is already in use" },
      }),
    ).toBe("A request could not be saved");
  });

  it("has words for an error without any", () => {
    expect(errorMessage(undefined)).toBe(
      "Something went wrong. Please try again.",
    );
  });
});
