import { PROBLEM_STATUSES } from "../../shared/constants";
import type { Problem } from "./api";
import { CATEGORIES } from "./categories";

// the longest description, notes or code the server takes
export const PROBLEM_TEXT_LIMIT = 20000;
export const TITLE_MESSAGE = "Title must be between 5 and 255 characters";

export const isTitle = (title: string) =>
  title.trim().length >= 5 && title.trim().length <= 255;

// Why the server would refuse a changed problem, checked here first so that nothing is shown that will not be
// saved. Null when there is no reason.
export const problemError = (next: Problem) => {
  if (typeof next.title === "string" && !isTitle(next.title))
    return TITLE_MESSAGE;
  if (next.externalLink && !/^https?:\/\/\S+$/i.test(next.externalLink.trim()))
    return "Link must start with http:// or https://";
  if ((next.externalLink || "").length > 2048)
    return "Link must be at most 2048 characters";
  if ((next.difficulty || "").length > 10)
    return "Difficulty must be at most 10 characters";
  const statuses: string[] = PROBLEM_STATUSES.map((status) => status.value);
  if (next.status && !statuses.includes(next.status))
    return `Unknown status '${next.status}'. Use one of: ${statuses.join(", ")}`;
  if (
    (next.description || "").length > PROBLEM_TEXT_LIMIT ||
    (next.solution || "").length > PROBLEM_TEXT_LIMIT ||
    (next.code || "").length > PROBLEM_TEXT_LIMIT
  )
    return `Description, notes and code must be at most ${PROBLEM_TEXT_LIMIT} characters`;
  if (
    (next.tags ?? []).length > 20 ||
    (next.tags ?? []).some((tag) => tag.length > 50)
  )
    return "A problem can have at most 20 tags, each at most 50 characters";
  if (!CATEGORIES.some((category) => category.name === next.categoryName))
    return "Category not found";
  return null;
};
