import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

export const documentService = {
  list(type) {
    return apiClient.get(`/documents${buildQuery({ type })}`);
  },
  getById(id) {
    return apiClient.get(`/documents/${id}`);
  },
  upload(formData) {
    return apiClient.postForm("/documents", formData);
  },
  update(id, body) {
    return apiClient.put(`/documents/${id}`, body);
  },
  remove(id) {
    return apiClient.delete(`/documents/${id}`);
  },
  download(id) {
    return apiClient.getBlob(`/documents/${id}/download`);
  },
};
