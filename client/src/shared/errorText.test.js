import { describe, expect, it } from "vitest";
import { errorText } from "./errorText";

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
