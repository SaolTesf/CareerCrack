import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

export const eventService = {
  calendar(params) {
    return apiClient.get(`/events${buildQuery(params)}`);
  },
  listForApplication(id) {
    return apiClient.get(`/applications/${id}/events`);
  },
  getById(applicationId, id) {
    return apiClient.get(`/applications/${applicationId}/events/${id}`);
  },
  create(applicationId, body) {
    return apiClient.post(`/applications/${applicationId}/events`, body);
  },
  update(applicationId, id, body) {
    return apiClient.put(`/applications/${applicationId}/events/${id}`, body);
  },
  remove(applicationId, id) {
    return apiClient.delete(`/applications/${applicationId}/events/${id}`);
  },
  setCompleted(id, completed) {
    return apiClient.patch(
      `/events/${id}/complete${buildQuery({ completed })}`,
      {},
    );
  },
};
