import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

export const activityService = {
  list(applicationId, params = {}) {
    return apiClient.get(
      `/applications/${applicationId}/activities${buildQuery(params)}`,
    );
  },
  getById(applicationId, id) {
    return apiClient.get(`/applications/${applicationId}/activities/${id}`);
  },
  create(applicationId, body) {
    return apiClient.post(`/applications/${applicationId}/activities`, body);
  },
  update(applicationId, id, body) {
    return apiClient.put(
      `/applications/${applicationId}/activities/${id}`,
      body,
    );
  },
  remove(applicationId, id) {
    return apiClient.delete(`/applications/${applicationId}/activities/${id}`);
  },
};
