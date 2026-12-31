import { describe, expect, it } from "vitest";
import { isWebLink } from "./links";

describe("isWebLink", () => {
  it.each([
    "http://example.com",
    "https://example.com/jobs?id=1",
    "HTTPS://EXAMPLE.COM",
  ])("links %s", (value) => {
    expect(isWebLink(value)).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    " https://example.com",
    "data:text/html,<p>hi</p>",
    "example.com",
    "//example.com",
    "mailto:a@example.com",
    "",
    null,
    undefined,
  ])("does not link %s", (value) => {
    expect(isWebLink(value)).toBe(false);
  });
});
