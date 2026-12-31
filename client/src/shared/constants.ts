// The server's fixed choices, with the words and colors the app shows for them.
export interface Option<V extends string = string> {
  value: V;
  label: string;
  color: string;
}

export const APPLICATION_STATUSES = [
  { value: "BOOKMARKED", label: "Bookmarked", color: "#8b98a5" },
  { value: "APPLIED", label: "Applied", color: "#4b83bd" },
  { value: "INTERVIEWING", label: "Interviewing", color: "#d6a53c" },
  { value: "OFFER_RECEIVED", label: "Offer received", color: "#45956b" },
  { value: "REJECTED", label: "Rejected", color: "#c45e5e" },
  { value: "WITHDRAWN", label: "Withdrawn", color: "#9aa3aa" },
] as const satisfies readonly Option[];
export const WORK_MODES = [
  { value: "ONSITE", label: "On-site", color: "#8b98a5" },
  { value: "HYBRID", label: "Hybrid", color: "#d6a53c" },
  { value: "REMOTE", label: "Remote", color: "#4b83bd" },
] as const satisfies readonly Option[];
export const SALARY_PERIODS = [
  { value: "YEARLY", label: "per year", color: "#4b83bd" },
  { value: "HOURLY", label: "per hour", color: "#45956b" },
] as const satisfies readonly Option[];
export const EVENT_TYPES = [
  { value: "FOLLOW_UP", label: "Follow-up", color: "#4b83bd" },
  { value: "INTERVIEW", label: "Interview", color: "#d6a53c" },
  { value: "ASSESSMENT", label: "Assessment", color: "#855fb4" },
  { value: "OFFER_DEADLINE", label: "Offer deadline", color: "#c45e5e" },
  { value: "OTHER", label: "Other", color: "#8b98a5" },
] as const satisfies readonly Option[];
export const ACTIVITY_TYPES = [
  { value: "NOTE", label: "Note", color: "#8b98a5" },
  { value: "INTERVIEW", label: "Interview", color: "#d6a53c" },
  { value: "EMAIL", label: "Email", color: "#4b83bd" },
  { value: "CALL", label: "Call", color: "#45956b" },
  { value: "OTHER", label: "Other", color: "#8b98a5" },
] as const satisfies readonly Option[];
export const DOCUMENT_TYPES = [
  { value: "RESUME", label: "Resume", color: "#4b83bd" },
  { value: "COVER_LETTER", label: "Cover letter", color: "#45956b" },
  { value: "OTHER", label: "Other", color: "#8b98a5" },
] as const satisfies readonly Option[];
export const IMPORT_FORMATS = [
  { value: "CSV", label: "CSV", color: "#45956b" },
  { value: "XLSX", label: "Excel", color: "#4b83bd" },
] as const satisfies readonly Option[];
export const IMPORT_STATUSES = [
  { value: "PENDING", label: "Pending", color: "#d6a53c" },
  { value: "COMPLETED", label: "Completed", color: "#45956b" },
  { value: "FAILED", label: "Failed", color: "#c45e5e" },
] as const satisfies readonly Option[];

// how far you are with a practice problem; the pages color these themselves
export const PROBLEM_STATUSES = [
  { value: "TODO", label: "To do" },
  { value: "ATTEMPTED", label: "Attempted" },
  { value: "REVIEW", label: "Review" },
  { value: "SOLVED", label: "Solved" },
  { value: "MASTERED", label: "Mastered" },
] as const satisfies readonly { value: string; label: string }[];

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]["value"];
export type WorkMode = (typeof WORK_MODES)[number]["value"];
export type SalaryPeriod = (typeof SALARY_PERIODS)[number]["value"];
export type EventType = (typeof EVENT_TYPES)[number]["value"];
export type ActivityType = (typeof ACTIVITY_TYPES)[number]["value"];
export type DocumentType = (typeof DOCUMENT_TYPES)[number]["value"];
export type ImportFormat = (typeof IMPORT_FORMATS)[number]["value"];
export type ImportStatus = (typeof IMPORT_STATUSES)[number]["value"];
