import { apiClient, type Page } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";
import type { ListParams } from "../../shared/useListParams";

export interface Contact {
  id: number;
  companyId: number;
  companyName: string;
  name: string;
  contactRole: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContactBody {
  companyId: number | null;
  name: string | null;
  contactRole: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  notes: string | null;
}

export const contactService = {
  list(params: ListParams | { page: number; size: number }) {
    return apiClient.get<Page<Contact>>(`/contacts${buildQuery(params)}`);
  },
  create(body: ContactBody) {
    return apiClient.post<Contact>("/contacts", body);
  },
  update(id: number, body: ContactBody) {
    return apiClient.put<Contact>(`/contacts/${id}`, body);
  },
  remove(id: number) {
    return apiClient.delete<void>(`/contacts/${id}`);
  },
};
