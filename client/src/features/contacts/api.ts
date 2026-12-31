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
  // one page after another until the last
  async listAll() {
    const all: Contact[] = [];
    let current = 0;
    let page: Page<Contact>;
    do {
      page = await contactService.list({ page: current, size: 100 });
      all.push(...(page.content || []));
      current += 1;
    } while (page.last === false && current < page.totalPages);
    return all;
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
