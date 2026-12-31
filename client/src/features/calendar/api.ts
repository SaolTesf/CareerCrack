import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";
import type { EventType } from "../../shared/constants";

export interface CalendarEvent {
  id: number;
  applicationId: number;
  roleTitle: string;
  companyName: string;
  eventType: EventType;
  title: string;
  eventAt: string;
  location: string | null;
  remindAt: string | null;
  completed: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventBody {
  eventType: string | null;
  title: string | null;
  eventAt: string | null;
  location: string | null;
  remindAt: string | null;
  completed: boolean;
  notes: string | null;
}

export const eventService = {
  calendar(params: { from: string; to: string; includeCompleted: boolean }) {
    return apiClient.get<CalendarEvent[]>(`/events${buildQuery(params)}`);
  },
  listForApplication(id: number) {
    return apiClient.get<CalendarEvent[]>(`/applications/${id}/events`);
  },
  create(applicationId: number, body: EventBody) {
    return apiClient.post<CalendarEvent>(
      `/applications/${applicationId}/events`,
      body,
    );
  },
  update(applicationId: number, id: number, body: EventBody) {
    return apiClient.put<CalendarEvent>(
      `/applications/${applicationId}/events/${id}`,
      body,
    );
  },
  remove(applicationId: number, id: number) {
    return apiClient.delete<void>(
      `/applications/${applicationId}/events/${id}`,
    );
  },
  setCompleted(id: number, completed: boolean) {
    return apiClient.patch<CalendarEvent>(
      `/events/${id}/complete${buildQuery({ completed })}`,
      {},
    );
  },
};
