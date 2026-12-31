import { apiClient, type Page } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";
import type { ListParams } from "../../shared/useListParams";
import type { Contact } from "../contacts/api";

export interface Company {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyBody {
  name: string | null;
  website: string | null;
  industry: string | null;
  location: string | null;
  notes: string | null;
}

export const companyService = {
  list(params: ListParams) {
    return apiClient.get<Page<Company>>(`/companies${buildQuery(params)}`);
  },
  search(q: string) {
    return apiClient.get<Company[]>(`/companies/search${buildQuery({ q })}`);
  },
  getById(id: number | string) {
    return apiClient.get<Company>(`/companies/${id}`);
  },
  getContacts(id: number) {
    return apiClient.get<Contact[]>(`/companies/${id}/contacts`);
  },
  create(body: CompanyBody) {
    return apiClient.post<Company>("/companies", body);
  },
  update(id: number, body: CompanyBody) {
    return apiClient.put<Company>(`/companies/${id}`, body);
  },
  remove(id: number) {
    return apiClient.delete<void>(`/companies/${id}`);
  },
};
