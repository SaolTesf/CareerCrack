import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

export const companyService = {
  list(params) {
    return apiClient.get(`/companies${buildQuery(params)}`);
  },
  search(q) {
    return apiClient.get(`/companies/search${buildQuery({ q })}`);
  },
  getById(id) {
    return apiClient.get(`/companies/${id}`);
  },
  getContacts(id) {
    return apiClient.get(`/companies/${id}/contacts`);
  },
  create(body) {
    return apiClient.post("/companies", body);
  },
  update(id, body) {
    return apiClient.put(`/companies/${id}`, body);
  },
  remove(id) {
    return apiClient.delete(`/companies/${id}`);
  },
};
