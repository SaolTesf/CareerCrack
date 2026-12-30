import { describe, expect, it } from "vitest";
import {
  preferenceKey,
  readPreferences,
  writePreferences,
} from "./usePreferences";

const memoryStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
};

describe("preference storage", () => {
  it("uses defaults when nothing is stored", () => {
    expect(readPreferences(1, memoryStorage())).toEqual({
      defaultApplicationsView: "board",
      rowsPerPage: 20,
    });
  });

  it("uses defaults when stored JSON is corrupt", () => {
    const storage = memoryStorage();
    storage.setItem(preferenceKey(1), "{");
    expect(readPreferences(1, storage)).toEqual({
      defaultApplicationsView: "board",
      rowsPerPage: 20,
    });
  });

  it("falls back to the default for an invalid stored value", () => {
    const storage = memoryStorage();
    storage.setItem(
      preferenceKey(1),
      JSON.stringify({ defaultApplicationsView: "cards", rowsPerPage: 200 }),
    );
    expect(readPreferences(1, storage)).toEqual({
      defaultApplicationsView: "board",
      rowsPerPage: 20,
    });
  });

  it("persists preferences under a user-specific key", () => {
    const storage = memoryStorage();
    expect(
      writePreferences(
        1,
        { defaultApplicationsView: "table", rowsPerPage: 50 },
        storage,
      ),
    ).toBe(true);
    expect(readPreferences(1, storage)).toEqual({
      defaultApplicationsView: "table",
      rowsPerPage: 50,
    });
    expect(storage.getItem(preferenceKey(1))).not.toBeNull();
  });

  it("does not share preferences between users", () => {
    const storage = memoryStorage();
    writePreferences(
      1,
      { defaultApplicationsView: "table", rowsPerPage: 50 },
      storage,
    );
    expect(readPreferences(2, storage)).toEqual({
      defaultApplicationsView: "board",
      rowsPerPage: 20,
    });
  });
});
