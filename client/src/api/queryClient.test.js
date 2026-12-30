// @vitest-environment jsdom
// The data library is set up to behave as the pages did when they loaded their data by hand.
import {
  focusManager,
  onlineManager,
  QueryObserver,
} from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { createQueryClient } from "./queryClient";

let stop = () => {};

afterEach(() => {
  stop();
  stop = () => {};
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
});

// what a page does: ask for data, and keep asking for as long as it is open
const open = (client, queryFn) => {
  const observer = new QueryObserver(client, { queryKey: ["list"], queryFn });
  client.mount();
  const unsubscribe = observer.subscribe(() => {});
  stop = () => {
    unsubscribe();
    client.unmount();
  };
  return observer;
};
const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

it("shows a failed load at once instead of trying again", async () => {
  const load = vi.fn().mockRejectedValue(new Error("down"));
  const observer = open(createQueryClient(), load);

  await vi.waitFor(() =>
    expect(observer.getCurrentResult().isError).toBe(true),
  );

  expect(load).toHaveBeenCalledTimes(1);
});

it("does not load again when the window gets the focus or the network returns", async () => {
  const load = vi.fn().mockResolvedValue([]);
  const observer = open(createQueryClient(), load);
  await vi.waitFor(() =>
    expect(observer.getCurrentResult().isSuccess).toBe(true),
  );

  focusManager.setFocused(false);
  focusManager.setFocused(true);
  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
  await tick();

  expect(load).toHaveBeenCalledTimes(1);
});

it("sends requests although the browser believes it is offline", async () => {
  onlineManager.setOnline(false);
  const load = vi.fn().mockResolvedValue([]);
  const client = createQueryClient();
  open(client, load);
  const save = vi.fn().mockResolvedValue("saved");

  await client.getMutationCache().build(client, { mutationFn: save }).execute();

  expect(load).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledTimes(1);
});

it("keeps nothing once the page that asked for it is closed", async () => {
  const client = createQueryClient();
  const observer = open(client, async () => ["a"]);
  await vi.waitFor(() =>
    expect(observer.getCurrentResult().isSuccess).toBe(true),
  );
  expect(client.getQueryData(["list"])).toEqual(["a"]);

  stop();
  await tick();

  expect(client.getQueryData(["list"])).toBeUndefined();
});
