import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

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
