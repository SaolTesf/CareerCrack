import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

export const importService = {
  template(format) {
    return apiClient.getBlob(
      `/imports/template${buildQuery({ format: format.toLowerCase() })}`,
    );
  },
  upload(formData) {
    return apiClient.postForm("/imports", formData);
  },
  list(params) {
    return apiClient.get(`/imports${buildQuery(params)}`);
  },
  getById(id) {
    return apiClient.get(`/imports/${id}`);
  },
  undo(id) {
    return apiClient.delete(`/imports/${id}`);
  },
};
