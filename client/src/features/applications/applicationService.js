import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

export const applicationService = {
  list(params) {
    return apiClient.get(`/applications${buildQuery(params)}`);
  },
  board() {
    return apiClient.get("/applications/board");
  },
  getById(id) {
    return apiClient.get(`/applications/${id}`);
  },
  create(body) {
    return apiClient.post("/applications", body);
  },
  update(id, body) {
    return apiClient.put(`/applications/${id}`, body);
  },
  remove(id) {
    return apiClient.delete(`/applications/${id}`);
  },
  updateStatus(id, body) {
    return apiClient.patch(`/applications/${id}/status`, body);
  },
  history(id) {
    return apiClient.get(`/applications/${id}/history`);
  },
  setContacts(id, contactIds) {
    return apiClient.put(`/applications/${id}/contacts`, { contactIds });
  },
  setDocuments(id, documentIds) {
    return apiClient.put(`/applications/${id}/documents`, { documentIds });
  },
};
