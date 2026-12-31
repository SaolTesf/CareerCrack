import { useQuery } from "@tanstack/react-query";
import { dashboardService } from "./api";

export const dashboardKeys = { all: ["dashboard"] as const };

export const useDashboard = () =>
  useQuery({
    queryKey: dashboardKeys.all,
    queryFn: async () => (await dashboardService.get()) ?? null,
  });
