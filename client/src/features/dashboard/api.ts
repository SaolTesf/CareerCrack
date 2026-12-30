import { apiClient } from "../../api/client";
import type { ApplicationStatus, SalaryPeriod } from "../../shared/constants";
import type { CalendarEvent } from "../calendar/api";

export interface RecentApplication {
  id: number;
  companyName: string;
  roleTitle: string;
  status: ApplicationStatus;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: SalaryPeriod | null;
  updatedAt: string;
}

export interface Dashboard {
  funnel: {
    total: number;
    applied: number;
    interviewed: number;
    offers: number;
    rejected: number;
    withdrawn: number;
    interviewRate: number | null;
    offerRate: number | null;
  };
  byStatus: { status: ApplicationStatus; count: number }[];
  appliedPerWeek: { weekStart: string; count: number }[];
  upcomingEvents: CalendarEvent[];
  overdueEvents: CalendarEvent[];
  recentApplications: RecentApplication[];
}

export const dashboardService = {
  get() {
    return apiClient.get<Dashboard>("/dashboard");
  },
};
