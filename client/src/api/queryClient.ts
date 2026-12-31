import {
  notifyManager,
  QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

// The library waits a moment before it tells the page about a change. The pages changed at once, so a ticked-off
// event leaves its list on the click itself.
notifyManager.setScheduler((notify) => notify());

// Server data behaves as it did when every page loaded its own: asked for when a page opens, refused at once
// when it fails, sent even if the browser believes it is offline, and forgotten when the page closes.
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        gcTime: 0,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        networkMode: "always",
      },
      mutations: { networkMode: "always" },
    },
  });

// Reads again what a change has made stale. A request that is already on its way may have left before the change
// did, and the library would keep it for a list that has nothing to show yet, so it is dropped first. Both calls
// happen in one go, so that the page is not drawn in between.
export const readAgain = (client: QueryClient, queryKey: QueryKey) => {
  void client.cancelQueries({ queryKey });
  return client.invalidateQueries({ queryKey });
};
