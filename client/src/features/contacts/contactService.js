import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

export const contactService = {
  list(params) {
    return apiClient.get(`/contacts${buildQuery(params)}`);
  },
  getById(id) {
    return apiClient.get(`/contacts/${id}`);
  },
  create(body) {
    return apiClient.post("/contacts", body);
  },
  update(id, body) {
    return apiClient.put(`/contacts/${id}`, body);
  },
  remove(id) {
    return apiClient.delete(`/contacts/${id}`);
  },
};
