import { PROBLEM_STATUSES } from "../../../shared/constants";
import { CATEGORIES } from "../categories";

export interface Choice {
  value: string;
  label: string;
}

export const STATUS_OPTIONS: readonly Choice[] = PROBLEM_STATUSES;
export const DIFFICULTY_OPTIONS: readonly Choice[] = [
  "easy",
  "medium",
  "hard",
  "hardcore",
].map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
export const CATEGORY_OPTIONS: readonly Choice[] = CATEGORIES.map((c) => ({
  value: c.name,
  label: c.label,
}));

export const labelOf = (options: readonly Choice[], value: unknown) =>
  options.find((o) => o.value === value)?.label ?? String(value ?? "");
