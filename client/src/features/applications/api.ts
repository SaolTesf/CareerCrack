import { apiClient, type Page } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";
import type {
  ActivityType,
  ApplicationStatus,
  SalaryPeriod,
  WorkMode,
} from "../../shared/constants";
import type { ListParams } from "../../shared/useListParams";
import type { CalendarEvent } from "../calendar/api";
import type { Company } from "../companies/api";
import type { Contact } from "../contacts/api";
import type { StoredDocument } from "../documents/api";

// what the board and the table show of an application
export interface ApplicationSummary {
  id: number;
  companyId: number;
  companyName: string;
  roleTitle: string;
  status: ApplicationStatus;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: SalaryPeriod | null;
  location: string | null;
  workMode: WorkMode | null;
  jobUrl: string | null;
  postingDate: string | null;
  appliedDate: string | null;
  source: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface StatusChange {
  id: number;
  // none on the first change, when the application was created
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedAt: string;
}

// one application with everything its own page shows
export interface Application extends ApplicationSummary {
  jobDescription: string | null;
  notes: string | null;
  importJobId: number | null;
  company: Company | null;
  contacts: Contact[];
  documents: StoredDocument[];
  statusHistory: StatusChange[];
  events: CalendarEvent[];
}

export interface BoardColumn {
  status: ApplicationStatus;
  count: number;
  applications: ApplicationSummary[];
}

export interface ListFilters {
  status: string;
  search: string;
  companyId: number | string;
  appliedFrom: string;
  appliedTo: string;
}

// quick add sends only the first four
export interface ApplicationBody {
  companyId: number | null;
  companyName: string | null;
  roleTitle: string | null;
  status: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  salaryPeriod?: string | null;
  location?: string | null;
  workMode?: string | null;
  jobUrl?: string | null;
  jobDescription?: string | null;
  postingDate?: string | null;
  appliedDate?: string | null;
  source?: string | null;
  notes?: string | null;
}

export interface Activity {
  id: number;
  applicationId: number;
  eventId: number | null;
  eventTitle: string | null;
  activityType: ActivityType;
  title: string;
  occurredAt: string;
  questionsAsked: string | null;
  notes: string | null;
  selfRating: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityBody {
  activityType: string | null;
  title: string | null;
  occurredAt: string | null;
  eventId: number | null;
  questionsAsked: string | null;
  notes: string | null;
  selfRating: number | null;
}

export const applicationService = {
  list(params: ListParams & ListFilters) {
    return apiClient.get<Page<ApplicationSummary>>(
      `/applications${buildQuery(params)}`,
    );
  },
  board() {
    return apiClient.get<BoardColumn[]>("/applications/board");
  },
  getById(id: string) {
    return apiClient.get<Application>(`/applications/${id}`);
  },
  create(body: ApplicationBody) {
    return apiClient.post<Application>("/applications", body);
  },
  update(id: string, body: ApplicationBody) {
    return apiClient.put<Application>(`/applications/${id}`, body);
  },
  remove(id: string) {
    return apiClient.delete<void>(`/applications/${id}`);
  },
  // answers with the column the application is now in
  updateStatus(
    id: number | string,
    body: { status: string; sortOrder?: number },
  ) {
    return apiClient.patch<BoardColumn>(`/applications/${id}/status`, body);
  },
  history(id: string) {
    return apiClient.get<StatusChange[]>(`/applications/${id}/history`);
  },
  setContacts(id: number, contactIds: number[]) {
    return apiClient.put<Application>(`/applications/${id}/contacts`, {
      contactIds,
    });
  },
  setDocuments(id: number, documentIds: number[]) {
    return apiClient.put<Application>(`/applications/${id}/documents`, {
      documentIds,
    });
  },
};

export const activityService = {
  list(applicationId: number, params: ListParams) {
    return apiClient.get<Page<Activity>>(
      `/applications/${applicationId}/activities${buildQuery(params)}`,
    );
  },
  create(applicationId: number, body: ActivityBody) {
    return apiClient.post<Activity>(
      `/applications/${applicationId}/activities`,
      body,
    );
  },
  update(applicationId: number, id: number, body: ActivityBody) {
    return apiClient.put<Activity>(
      `/applications/${applicationId}/activities/${id}`,
      body,
    );
  },
  remove(applicationId: number, id: number) {
    return apiClient.delete<void>(
      `/applications/${applicationId}/activities/${id}`,
    );
  },
};
