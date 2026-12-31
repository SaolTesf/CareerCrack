import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readAgain } from "../../api/queryClient";
import { useLastData } from "../../shared/useLastData";
import type { ListParams } from "../../shared/useListParams";
import { companyKeys } from "../companies/queries";
import { contactService, type ContactBody } from "./api";

export const contactKeys = {
  lists: ["contacts", "list"] as const,
  list: (params: ListParams) => [...contactKeys.lists, params] as const,
};

export const useContacts = (params: ListParams) => {
  const query = useQuery({
    queryKey: contactKeys.list(params),
    queryFn: () => contactService.list(params),
  });
  return {
    page: useLastData(query.data),
    loading: query.isFetching,
    failure: query.error,
  };
};

// every contact there is, fetched only when asked for
export const useAllContacts = (enabled: boolean) => {
  const query = useQuery({
    queryKey: [...contactKeys.lists, "all"],
    queryFn: () => contactService.listAll(),
    enabled,
  });
  return { contacts: query.data, failure: query.error };
};

// contacts show on their own page and in a company's details: what is on screen is read again
const useReloadContacts = () => {
  const queryClient = useQueryClient();
  // not waited for: the form closes as soon as the contact is saved
  return () => {
    void readAgain(queryClient, contactKeys.lists);
    void readAgain(queryClient, companyKeys.contacts);
  };
};

export const useSaveContact = () => {
  const reload = useReloadContacts();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: ContactBody }) =>
      id ? contactService.update(id, body) : contactService.create(body),
    onSuccess: reload,
  });
};

export const useDeleteContact = () => {
  const reload = useReloadContacts();
  return useMutation({
    mutationFn: (id: number) => contactService.remove(id),
    onSuccess: reload,
  });
};
