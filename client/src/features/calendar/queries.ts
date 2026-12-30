import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

// Ticks an event off, or back on. What is on screen shows it at once, and takes it back if the server refuses.
// Not a useMutation, which sends its request a moment later: this one goes out on the click itself.
export const useCompleteEvent = () => {
  const queryClient = useQueryClient();
  const show = (shown: CalendarEvent) =>
    queryClient.setQueriesData<CalendarEvent[]>(
      { queryKey: eventKeys.lists },
      (list) => list?.map((event) => (event.id === shown?.id ? shown : event)),
    );
  return async (event: CalendarEvent, completed: boolean) => {
    const dashboard = queryClient.getQueryData<Dashboard>(dashboardKeys.all);
    show({ ...event, completed });
    // the dashboard lists only what is still to do
    if (dashboard && completed)
      queryClient.setQueryData<Dashboard>(dashboardKeys.all, {
        ...dashboard,
        upcomingEvents: without(dashboard.upcomingEvents, event.id),
        overdueEvents: without(dashboard.overdueEvents, event.id),
      });
    try {
      show(await eventService.setCompleted(event.id, completed));
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    } catch (error) {
      show(event);
      if (dashboard) queryClient.setQueryData(dashboardKeys.all, dashboard);
      throw error;
    }
  };
};

// reads the lists of events again after a change, without holding up whoever made it
const useReload = () => {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: eventKeys.lists });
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
