import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readAgain } from "../../api/queryClient";
import { useLastData } from "../../shared/useLastData";
import type { Dashboard } from "../dashboard/api";
import { dashboardKeys } from "../dashboard/queries";
import { eventService, type CalendarEvent, type EventBody } from "./api";

export const eventKeys = {
  // every list of events, whether of a month or of one application
  lists: ["events"] as const,
  calendar: (range: object) => ["events", "calendar", range] as const,
  forApplication: (id: number) => ["events", "application", id] as const,
};

export const useCalendarEvents = (range: {
  from: string;
  to: string;
  includeCompleted: boolean;
}) => {
  const query = useQuery({
    queryKey: eventKeys.calendar(range),
    queryFn: async () => (await eventService.calendar(range)) || [],
  });
  return {
    events: useLastData(query.data) ?? [],
    loading: query.isFetching,
    failure: query.error,
  };
};

// one application's events
export const useApplicationEvents = (applicationId: number) => {
  const query = useQuery({
    queryKey: eventKeys.forApplication(applicationId),
    queryFn: async () =>
      (await eventService.listForApplication(applicationId)) || [],
  });
  return {
    events: query.data ?? [],
    // only the first time: a list that is read again stays on screen
    loading: query.isPending,
    failure: query.error,
  };
};

const without = (events: CalendarEvent[] = [], id: number) =>
  events.filter((event) => event.id !== id);

// puts one event back into a list kept in order of time, leaving the rest of the list as it is now
const putBack = (
  events: CalendarEvent[] = [],
  event: CalendarEvent | undefined,
  newestFirst = false,
) => {
  if (!event || events.some((other) => other.id === event.id)) return events;
  const order = newestFirst ? -1 : 1;
  return [...events, event].sort(
    (a, b) => order * (Date.parse(a.eventAt) - Date.parse(b.eventAt)),
  );
};

// Ticks an event off, or back on. What is on screen shows it at once, and takes it back if the server refuses.
// Not a useMutation, which sends its request a moment later: this one goes out on the click itself.
export const useCompleteEvent = () => {
  const queryClient = useQueryClient();
  const show = (shown: CalendarEvent) =>
    queryClient.setQueriesData<CalendarEvent[]>(
      { queryKey: eventKeys.lists },
      (list) => list?.map((event) => (event.id === shown?.id ? shown : event)),
    );
  const changeDashboard = (change: (now: Dashboard) => Partial<Dashboard>) =>
    queryClient.setQueryData<Dashboard>(
      dashboardKeys.all,
      (now) => now && { ...now, ...change(now) },
    );
  return async (event: CalendarEvent, completed: boolean) => {
    const before = queryClient.getQueryData<Dashboard>(dashboardKeys.all);
    show({ ...event, completed });
    // the dashboard lists only what is still to do
    if (completed)
      changeDashboard((now) => ({
        upcomingEvents: without(now.upcomingEvents, event.id),
        overdueEvents: without(now.overdueEvents, event.id),
      }));
    try {
      show(await eventService.setCompleted(event.id, completed));
      void readAgain(queryClient, dashboardKeys.all);
    } catch (error) {
      show(event);
      // only this one goes back: others may have been ticked off meanwhile
      const was = (events: CalendarEvent[] = []) =>
        events.find((other) => other.id === event.id);
      if (completed)
        changeDashboard((now) => ({
          upcomingEvents: putBack(
            now.upcomingEvents,
            was(before?.upcomingEvents),
          ),
          overdueEvents: putBack(
            now.overdueEvents,
            was(before?.overdueEvents),
            true,
          ),
        }));
      throw error;
    }
  };
};

// reads the lists of events again after a change, without holding up whoever made it
const useReload = () => {
  const queryClient = useQueryClient();
  return () => {
    void readAgain(queryClient, eventKeys.lists);
  };
};

export const useSaveEvent = () => {
  const reload = useReload();
  return useMutation({
    mutationFn: ({
      applicationId,
      id,
      body,
    }: {
      applicationId: number;
      id?: number;
      body: EventBody;
    }) =>
      id
        ? eventService.update(applicationId, id, body)
        : eventService.create(applicationId, body),
    onSuccess: reload,
  });
};

export const useDeleteEvent = () => {
  const reload = useReload();
  return useMutation({
    mutationFn: (event: { applicationId: number; id: number }) =>
      eventService.remove(event.applicationId, event.id),
    onSuccess: reload,
  });
};
