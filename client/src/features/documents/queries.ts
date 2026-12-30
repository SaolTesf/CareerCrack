import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { documentService, type DocumentDetails } from "./api";

export const documentKeys = { all: ["documents"] as const };

export const useDocuments = () => {
  const query = useQuery({
    queryKey: documentKeys.all,
    queryFn: async () => (await documentService.list()) || [],
  });
  return {
    documents: query.data ?? [],
    loading: query.isFetching,
    failure: query.error,
  };
};

// reads the list again after a change, without holding up whoever made it
const useReload = () => {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: documentKeys.all });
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
