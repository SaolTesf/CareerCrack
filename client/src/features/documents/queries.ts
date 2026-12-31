import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readAgain } from "../../api/queryClient";
import type { DocumentType } from "../../shared/constants";
import { documentService, type DocumentDetails } from "./api";

export const documentKeys = { all: ["documents"] as const };

// every version kept, or only those of one type
export const useDocuments = (type?: DocumentType) => {
  const query = useQuery({
    queryKey: [...documentKeys.all, type ?? "every type"],
    queryFn: async () => (await documentService.list(type)) || [],
  });
  return {
    documents: query.data ?? [],
    loading: query.isFetching,
    failure: query.error,
    reload: query.refetch,
  };
};

// reads the list again after a change, without holding up whoever made it
const useReload = () => {
  const queryClient = useQueryClient();
  return () => {
    void readAgain(queryClient, documentKeys.all);
  };
};

export const useUploadDocument = () => {
  const reload = useReload();
  return useMutation({
    mutationFn: (body: FormData) => documentService.upload(body),
    onSuccess: reload,
  });
};

export const useUpdateDocument = () => {
  const reload = useReload();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: DocumentDetails }) =>
      documentService.update(id, body),
    onSuccess: reload,
  });
};

export const useDeleteDocument = () => {
  const reload = useReload();
  return useMutation({
    mutationFn: (id: number) => documentService.remove(id),
    onSuccess: reload,
  });
};
