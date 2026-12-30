import type { Problem } from "./api";

const DONE = ["SOLVED", "MASTERED"];

const isDone = (problem: Partial<Problem>) =>
  DONE.includes(problem.status ?? "");

const group = (
  problems: Partial<Problem>[],
  key: "difficulty" | "categoryName",
) =>
  problems.reduce<Record<string, { total: number; done: number }>>(
    (acc, problem) => {
      const value = problem[key] ?? "unknown";
      acc[value] ??= { total: 0, done: 0 };
      acc[value].total += 1;
      if (isDone(problem)) acc[value].done += 1;
      return acc;
    },
    {},
  );

export const computeProblemStats = (problems: Partial<Problem>[]) => {
  const byStatus: Record<string, number> = {};
  const tagCounts: Record<string, number> = {};
  problems.forEach((problem) => {
    const status = String(problem.status);
    byStatus[status] = (byStatus[status] ?? 0) + 1;
    (problem.tags ?? []).forEach((tag) => {
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
    });
  });
  const weekAgo = Date.now() - 7 * 864e5;
  return {
    total: problems.length,
    done: problems.filter(isDone).length,
    thisWeek: problems.filter(
      (problem) => new Date(problem.updatedAt ?? "").getTime() > weekAgo,
    ).length,
    byStatus,
    byDifficulty: group(problems, "difficulty"),
    byCategory: group(problems, "categoryName"),
    topTags: Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12),
  };
};
