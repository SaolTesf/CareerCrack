import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readAgain } from "../../api/queryClient";
import { useLastData } from "../../shared/useLastData";
import type { ListParams } from "../../shared/useListParams";
import { companyService, type Company, type CompanyBody } from "./api";

export const companyKeys = {
  lists: ["companies", "list"] as const,
  list: (params: ListParams) => [...companyKeys.lists, params] as const,
  // an id from the address is text and one from a list is a number: both name the same company
  detail: (id: number | string | null) =>
    ["companies", "detail", String(id)] as const,
  contacts: ["companies", "contacts"] as const,
  contactsOf: (id: number | undefined) =>
    [...companyKeys.contacts, id] as const,
  search: (text: string) => ["companies", "search", text] as const,
};

export const useCompanies = (params: ListParams) => {
  const query = useQuery({
    queryKey: companyKeys.list(params),
    queryFn: () => companyService.list(params),
  });
  return {
    page: useLastData(query.data),
    loading: query.isFetching,
    failure: query.error,
  };
};

// one company: what the caller already knows of it, or else asked for
export const useCompany = (id: number | string | null, known?: Company) =>
  useQuery({
    queryKey: companyKeys.detail(id),
    queryFn: () => companyService.getById(id as number | string),
    enabled: id !== null,
    initialData: known,
    staleTime: Infinity,
  });

export const useCompanyContacts = (id: number | undefined) =>
  useQuery({
    queryKey: companyKeys.contactsOf(id),
    queryFn: () => companyService.getContacts(id as number),
    enabled: id !== undefined,
  });

export const useCompanySearch = (text: string, enabled: boolean) =>
  useQuery({
    queryKey: companyKeys.search(text),
    // a search that fails finds nothing
    queryFn: () =>
      companyService
        .search(text)
        .then((found) => (Array.isArray(found) ? found : []))
        .catch((): Company[] => []),
    enabled,
  });

export const useSaveCompany = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: CompanyBody }) =>
      id ? companyService.update(id, body) : companyService.create(body),
    onSuccess: (saved, { id }) => {
      // the open company shows what the server stored at once
      if (id) queryClient.setQueryData(companyKeys.detail(id), saved);
      // not waited for: the form closes as soon as the company is saved
      void readAgain(queryClient, companyKeys.lists);
    },
  });
};

export const useDeleteCompany = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => companyService.remove(id),
    onSuccess: () => {
      void readAgain(queryClient, companyKeys.lists);
    },
  });
};
