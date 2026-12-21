import { useCallback, useEffect, useRef, useState } from "react";
import { dashboardService } from "../../services/dashboardService";
import { documentService } from "../../services/documentService";
import { problemService } from "../../services/problemService";
import { errorText } from "../../shared/errorText";

const SOURCES = ["dashboard", "problems", "resumes"];
const initialStatus = () =>
  Object.fromEntries(SOURCES.map((source) => [source, { state: "loading" }]));

export const useHomeData = () => {
  const [dashboard, setDashboard] = useState(null);
  const [problems, setProblems] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [status, setStatus] = useState(initialStatus);
  const requestIds = useRef({ dashboard: 0, problems: 0, resumes: 0 });
  const mounted = useRef(false);

  const reload = useCallback(async (source) => {
    const sources = source && SOURCES.includes(source) ? [source] : SOURCES;
    const requestIdBySource = {};
    sources.forEach((item) => {
      requestIdBySource[item] = ++requestIds.current[item];
    });
    setStatus((current) => ({
      ...current,
      ...Object.fromEntries(
        sources.map((item) => [item, { state: "loading" }]),
      ),
    }));

    const requests = sources.map((item) => {
      if (item === "dashboard") return dashboardService.get();
      if (item === "problems") return problemService.getAllMine();
      return documentService.list("RESUME");
    });
    const results = await Promise.allSettled(requests);
    results.forEach((result, index) => {
      const currentSource = sources[index];
      if (
        !mounted.current ||
        requestIds.current[currentSource] !== requestIdBySource[currentSource]
      )
        return;
      if (result.status === "rejected") {
        setStatus((current) => ({
          ...current,
          [currentSource]: {
            state: "error",
            message: errorText(result.reason),
          },
        }));
        return;
      }

      if (currentSource === "dashboard") setDashboard(result.value || {});
      if (currentSource === "problems")
        setProblems(Array.isArray(result.value) ? result.value : []);
      if (currentSource === "resumes")
        setResumes(Array.isArray(result.value) ? result.value : []);
      setStatus((current) => ({
        ...current,
        [currentSource]: { state: "ready" },
      }));
    });
  }, []);

  useEffect(() => {
    mounted.current = true;
    let lastVisibilityReload = Date.now();
    reload();
    const handleVisibility = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastVisibilityReload >= 60_000
      ) {
        lastVisibilityReload = Date.now();
        reload();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      mounted.current = false;
      SOURCES.forEach((source) => {
        requestIds.current[source] += 1;
      });
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [reload]);

  return { dashboard, problems, resumes, status, reload };
};
