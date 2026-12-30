import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { errorText } from "../../shared/errorText";
import { useDashboard } from "../dashboard/queries";
import { useDocuments } from "../documents/queries";
import { problemService } from "../problems/problemService";

export type Source = "dashboard" | "problems" | "resumes";

export interface SourceStatus {
  state: "loading" | "ready" | "error";
  message?: string;
}

const statusOf = (loading: boolean, failure: unknown): SourceStatus =>
  loading
    ? { state: "loading" }
    : failure
      ? { state: "error", message: errorText(failure) }
      : { state: "ready" };

// the three things the home page shows, each with its own loading and failure
export const useHomeData = () => {
  const dashboard = useDashboard();
  const problems = useQuery({
    queryKey: ["problems", "mine"],
    queryFn: async () => {
      const all = await problemService.getAllMine();
      return Array.isArray(all) ? all : [];
    },
  });
  const resumes = useDocuments("RESUME");

  const reloadDashboard = dashboard.refetch;
  const reloadProblems = problems.refetch;
  const reloadResumes = resumes.reload;
  const reload = useCallback(
    (source?: Source) => {
      if (!source || source === "dashboard") void reloadDashboard();
      if (!source || source === "problems") void reloadProblems();
      if (!source || source === "resumes") void reloadResumes();
    },
    [reloadDashboard, reloadProblems, reloadResumes],
  );

  // coming back to the tab after a minute or more reads everything again
  useEffect(() => {
    let last = Date.now();
    const onVisibility = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - last >= 60_000
      ) {
        last = Date.now();
        reload();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [reload]);

  return {
    dashboard: dashboard.data,
    problems: problems.data ?? [],
    resumes: resumes.documents,
    status: {
      dashboard: statusOf(dashboard.isFetching, dashboard.error),
      problems: statusOf(problems.isFetching, problems.error),
      resumes: statusOf(resumes.loading, resumes.failure),
    },
    reload,
  };
};
