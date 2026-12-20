import { apiClient } from "./apiClient";
import { buildQuery } from "./buildQuery";

export const exportService = {
  applications(format) {
    return apiClient.getBlob(
      `/export/applications${buildQuery({ format: format.toLowerCase() })}`,
    );
  },
  backup() {
    return apiClient.getBlob("/export/backup");
  },
};
