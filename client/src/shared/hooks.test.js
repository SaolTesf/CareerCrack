// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAlert } from "./useAlert";
import { useDebouncedValue } from "./useDebouncedValue";
import { useLastData } from "./useLastData";

afterEach(() => vi.useRealTimers());

it("keeps the last failure on screen until it is dismissed", () => {
  const { result, rerender } = renderHook(({ failure }) => useAlert(failure), {
    initialProps: { failure: null },
  });
  expect(result.current[0]).toBe("");

  const down = new Error("Database is down");
  rerender({ failure: down });
  expect(result.current[0]).toBe("Database is down");

  // the next try succeeded: what was shown stays
  rerender({ failure: null });
  expect(result.current[0]).toBe("Database is down");

  act(() => result.current[1](""));
  rerender({ failure: null });
  expect(result.current[0]).toBe("");

  rerender({ failure: new Error("Still down") });
  expect(result.current[0]).toBe("Still down");
  act(() => result.current[1](""));
  rerender({ failure: null });
  rerender({ failure: down });
  expect(result.current[0]).toBe("Database is down");
});

it("shows the newest of several failures, and what a page adds itself", () => {
  const first = new Error("first");
  const { result, rerender } = renderHook(({ a, b }) => useAlert(a, b), {
    initialProps: { a: first, b: null },
  });
  expect(result.current[0]).toBe("first");

  rerender({ a: first, b: new Error("second") });
  expect(result.current[0]).toBe("second");

  act(() => result.current[1]("Could not delete"));
  expect(result.current[0]).toBe("Could not delete");
});

it("holds a value back until it has stopped changing", () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(
    ({ text }) => useDebouncedValue(text, 300),
    { initialProps: { text: "a" } },
  );
  expect(result.current).toBe("a");

  rerender({ text: "ab" });
  act(() => vi.advanceTimersByTime(200));
  rerender({ text: "abc" });
  act(() => vi.advanceTimersByTime(200));
  expect(result.current).toBe("a");

  act(() => vi.advanceTimersByTime(100));
  expect(result.current).toBe("abc");
});

it("goes on showing the last data while there is none", () => {
  const { result, rerender } = renderHook(({ data }) => useLastData(data), {
    initialProps: { data: undefined },
  });
  expect(result.current).toBeUndefined();

  rerender({ data: "page 1" });
  rerender({ data: undefined });
  expect(result.current).toBe("page 1");

  rerender({ data: "page 2" });
  expect(result.current).toBe("page 2");
});
