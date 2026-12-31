// The companies are real, so that this looks like an actual job search. The
// applications, people and numbers are made up.

import type { ApplicationStatus } from "../../shared/constants";

export interface SampleCard {
  id: string;
  role: string;
  company: string;
  stages: ApplicationStatus[];
}

// A card lists every stage it has been through. The last one is where it is now.
const card = (
  id: string,
  role: string,
  company: string,
  ...stages: ApplicationStatus[]
): SampleCard => ({ id, role, company, stages });

export const SAMPLE_CARDS = [
  card("nvidia", "Full-Stack Engineer", "NVIDIA", "BOOKMARKED"),
  card("netflix", "UI Engineer", "Netflix", "BOOKMARKED"),
  card("apple", "Software Engineer", "Apple", "BOOKMARKED", "APPLIED"),
  card("google", "Frontend Engineer", "Google", "BOOKMARKED", "APPLIED"),
  card(
    "amazon",
    "Software Dev Engineer II",
    "Amazon",
    "APPLIED",
    "INTERVIEWING",
  ),
  card(
    "meta",
    "Software Engineer, Product",
    "Meta",
    "APPLIED",
    "INTERVIEWING",
    "REJECTED",
  ),
  card(
    "microsoft",
    "Software Engineer II",
    "Microsoft",
    "APPLIED",
    "WITHDRAWN",
  ),
];

// The rest of the page follows this card from the first step to the offer.
export const FOLLOWED_CARD = "google";

// Line 4 is missing its colon, which the app's editor would point out.
export const SAMPLE_SOLUTION = {
  language: "python",
  errorLine: 4,
  code: `def merge(intervals):
    intervals.sort()
    merged = [intervals[0]]
    for start, end in intervals[1:]
        last = merged[-1]
        if start <= last[1]:
            last[1] = max(last[1], end)
        else:
            merged.append([start, end])
    return merged`,
};

// What someone wants to know before they sign up, in their words. This is not a
// list of the app's pages: nobody picks a job tracker for its settings.
export const FEATURES = [
  [
    "What's due",
    "Open CareerCrack to what's overdue and what's coming up in the next 48 hours, so a follow-up doesn't slip past you.",
  ],
  [
    "Board or table",
    "Drag applications from stage to stage, or switch to a table you can search, filter and sort once there are a lot of them.",
  ],
  [
    "Calendar",
    "See every interview, assessment, follow-up and offer deadline by month or as a list, each with its address or meeting link.",
  ],
  [
    "Resume versions",
    "Keep every version of your resume and cover letter with a note on what changed, and see which one you sent to each company.",
  ],
  [
    "Contacts",
    "Save recruiters and interviewers with their email, phone and LinkedIn, next to your notes on the company.",
  ],
  [
    "Interview practice",
    "Collect coding, behavioral and system design questions with your notes and solutions, and see which kind needs more work.",
  ],
  [
    "Interview and offer rates",
    "See how many of your applications turn into interviews and offers, and how many you send each week.",
  ],
  [
    "Import and export",
    "Bring your spreadsheet in with a CSV or Excel template, and take your applications out in either format whenever you like.",
  ],
].map(([name, description]) => ({ name, description }));
