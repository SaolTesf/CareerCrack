const DONE = ["SOLVED", "MASTERED"];

const group = (problems, key) =>
  problems.reduce((acc, problem) => {
    const value = problem[key] ?? "unknown";
    acc[value] ??= { total: 0, done: 0 };
    acc[value].total += 1;
    if (DONE.includes(problem.status)) acc[value].done += 1;
    return acc;
  }, {});

export const computeProblemStats = (problems) => {
  const byStatus = {};
  const tagCounts = {};
  problems.forEach((problem) => {
    byStatus[problem.status] = (byStatus[problem.status] ?? 0) + 1;
    (problem.tags ?? []).forEach((tag) => {
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
    });
  });
  const weekAgo = Date.now() - 7 * 864e5;
  return {
    total: problems.length,
    done: problems.filter((problem) => DONE.includes(problem.status)).length,
    thisWeek: problems.filter(
      (problem) => new Date(problem.updatedAt) > weekAgo,
    ).length,
    byStatus,
    byDifficulty: group(problems, "difficulty"),
    byCategory: group(problems, "categoryName"),
    topTags: Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12),
  };
};
