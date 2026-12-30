import { apiClient } from "../../api/client";

export const dashboardService = {
  get() {
    return apiClient.get("/dashboard");
  },
};
