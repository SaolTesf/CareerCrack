import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readAgain } from "../../api/queryClient";
import { useLastData } from "../../shared/useLastData";
import { importService } from "./api";

export const importKeys = {
  all: ["imports"] as const,
  page: (page: number) => [...importKeys.all, page] as const,
};

export const useImports = (page: number) => {
  const query = useQuery({
    queryKey: importKeys.page(page),
    queryFn: () => importService.list({ page, size: 20 }),
  });
  return {
    page: useLastData(query.data),
    loading: query.isFetching,
    failure: query.error,
  };
};

// reads the history again after a change, without holding up whoever made it
const useReload = () => {
  const queryClient = useQueryClient();
  return () => {
    void readAgain(queryClient, importKeys.all);
  };
};

export const useUploadImport = () => {
  const reload = useReload();
  return useMutation({
    mutationFn: (body: FormData) => importService.upload(body),
    onSuccess: reload,
  });
};

export const useUndoImport = () => {
  const reload = useReload();
  return useMutation({
    mutationFn: (id: number) => importService.undo(id),
    onSuccess: reload,
  });
};

// the whole report of one import, fetched when it is asked for
export const useImportReport = () =>
  useMutation({ mutationFn: (id: number) => importService.getById(id) });
