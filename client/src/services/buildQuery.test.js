// Runtime validation coverage for API query construction.
import { describe, expect, it } from "vitest";
import { buildQuery } from "./buildQuery";

describe("buildQuery", () => {
  it("omits empty and undefined values", () => {
    expect(
      buildQuery({
        page: 0,
        size: 20,
        sortBy: undefined,
        search: "",
        status: null,
      }),
    ).toBe("?page=0&size=20");
  });
});
