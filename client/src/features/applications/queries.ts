import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readAgain } from "../../api/queryClient";
import type { ApiError } from "../../api/client";
import { isRecordId } from "../../shared/ids";
import { useLastData } from "../../shared/useLastData";
import type { ListParams } from "../../shared/useListParams";
import {
  activityService,
  applicationService,
  type ActivityBody,
  type ApplicationBody,
  type ApplicationSummary,
  type BoardColumn,
  type ListFilters,
} from "./api";
import { moveCard } from "./moveCard";

export const applicationKeys = {
  board: ["applications", "board"] as const,
  lists: ["applications", "list"] as const,
  list: (params: object) => [...applicationKeys.lists, params] as const,
  // one application together with its stage history
  pages: ["applications", "page"] as const,
  page: (id: string) => [...applicationKeys.pages, id] as const,
  activities: (id: number) => ["applications", "activities", id] as const,
};

export const useBoard = (enabled: boolean) => {
  const query = useQuery({
    queryKey: applicationKeys.board,
    queryFn: async () => (await applicationService.board()) || [],
    enabled,
  });
  return {
    columns: query.data ?? [],
    loading: query.isFetching,
    failure: query.error,
  };
};

export const useApplicationList = (
  params: ListParams & ListFilters,
  enabled: boolean,
) => {
  const query = useQuery({
    queryKey: applicationKeys.list(params),
    queryFn: () => applicationService.list(params),
    enabled,
  });
  return {
    page: useLastData(query.data),
    loading: query.isFetching,
    failure: query.error,
  };
};

// reads the board and the lists again after a change, without holding up whoever made it
const useReloadLists = () => {
  const queryClient = useQueryClient();
  return () => {
    void readAgain(queryClient, applicationKeys.board);
    void readAgain(queryClient, applicationKeys.lists);
  };
};

export const useCreateApplication = () => {
  const reload = useReloadLists();
  return useMutation({
    mutationFn: (body: ApplicationBody) => applicationService.create(body),
    onSuccess: reload,
  });
};

export interface CardMove {
  application: ApplicationSummary;
  status: string;
  // the place in the column, when the card was dropped on another
  index?: number;
}

// The card moves at once. The server's answer then replaces the column it went to, and a refusal puts the
// board back as it was.
export const useMoveCard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ application, status, index }: CardMove) =>
      applicationService.updateStatus(application.id, {
        status,
        ...(index !== undefined ? { sortOrder: index } : {}),
      }),
    onMutate: ({ application, status, index }) => {
      const before = queryClient.getQueryData<BoardColumn[]>(
        applicationKeys.board,
      );
      queryClient.setQueryData<BoardColumn[]>(
        applicationKeys.board,
        (board) => board && moveCard(board, application, status, index),
      );
      return { before };
    },
    onSuccess: (column, { status }) => {
      queryClient.setQueryData<BoardColumn[]>(applicationKeys.board, (board) =>
        board?.map((item) => (item.status === status ? column : item)),
      );
    },
    onError: (_error, _move, context) => {
      queryClient.setQueryData(applicationKeys.board, context?.before);
    },
  });
};

// an application and its history are read together: the page needs both or neither
const fetchPage = async (id: string) => {
  const [application, changes] = await Promise.all([
    applicationService.getById(id),
    applicationService.history(id),
  ]);
  return { application, history: changes || application.statusHistory || [] };
};
type PageData = Awaited<ReturnType<typeof fetchPage>>;

export const useApplicationPage = (id: string) => {
  const query = useQuery({
    queryKey: applicationKeys.page(id),
    queryFn: () => fetchPage(id),
    enabled: isRecordId(id),
  });
  return {
    application: query.data?.application,
    history: query.data?.history ?? [],
    loading: query.isFetching,
    failure: query.error as ApiError | null,
  };
};

const useReloadPage = (id: string) => {
  const queryClient = useQueryClient();
  return () => {
    void readAgain(queryClient, applicationKeys.page(id));
  };
};

// the stage changes on screen at once, and changes back if the server refuses
export const useChangeStage = (id: string) => {
  const queryClient = useQueryClient();
  const key = applicationKeys.page(id);
  const patch = (change: (page: PageData) => Partial<PageData>) =>
    queryClient.setQueryData<PageData>(
      key,
      (page) => page && { ...page, ...change(page) },
    );
  return useMutation({
    mutationFn: async (status: string) => {
      const column = await applicationService.updateStatus(id, { status });
      const updated = column?.applications?.find(
        (item) => String(item.id) === id,
      );
      patch((page) => ({
        application: {
          ...page.application,
          ...updated,
        } as PageData["application"],
      }));
      return applicationService.history(id);
    },
    onMutate: (status) => {
      const before = queryClient.getQueryData<PageData>(key);
      patch((page) => ({
        application: {
          ...page.application,
          status,
        } as PageData["application"],
      }));
      return { before };
    },
    onSuccess: (history) => {
      patch(() => ({ history: history || [] }));
    },
    onError: (_error, _status, context) => {
      queryClient.setQueryData(key, context?.before);
    },
  });
};

export const useUpdateApplication = (id: string) => {
  const queryClient = useQueryClient();
  const reload = useReloadPage(id);
  return useMutation({
    mutationFn: (body: ApplicationBody) => applicationService.update(id, body),
    onSuccess: (saved) => {
      // what the server stored shows at once, and everything is read again
      queryClient.setQueryData<PageData>(
        applicationKeys.page(id),
        (page) => page && { ...page, application: saved },
      );
      reload();
    },
  });
};

export const useDeleteApplication = () => {
  const reload = useReloadLists();
  return useMutation({
    mutationFn: (id: string) => applicationService.remove(id),
    onSuccess: reload,
  });
};

// reads the application on screen again after its links change
const useReloadLinks = () => {
  const queryClient = useQueryClient();
  return () => {
    void readAgain(queryClient, applicationKeys.pages);
  };
};

export const useLinkContacts = (applicationId: number) => {
  const reload = useReloadLinks();
  return useMutation({
    mutationFn: (contactIds: number[]) =>
      applicationService.setContacts(applicationId, contactIds),
    onSuccess: reload,
  });
};

export const useLinkDocuments = (applicationId: number) => {
  const reload = useReloadLinks();
  return useMutation({
    mutationFn: (documentIds: number[]) =>
      applicationService.setDocuments(applicationId, documentIds),
    onSuccess: reload,
  });
};

export const useActivities = (applicationId: number, page: number) => {
  const params = {
    page,
    size: 10,
    sortBy: "occurredAt",
    ascending: false,
  };
  const query = useQuery({
    queryKey: [...applicationKeys.activities(applicationId), params],
    queryFn: () => activityService.list(applicationId, params),
  });
  return {
    page: useLastData(query.data),
    loading: query.isFetching,
    failure: query.error,
  };
};

const useReloadActivities = (applicationId: number) => {
  const queryClient = useQueryClient();
  return () => {
    void readAgain(queryClient, applicationKeys.activities(applicationId));
  };
};

export const useSaveActivity = (applicationId: number) => {
  const reload = useReloadActivities(applicationId);
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: ActivityBody }) =>
      id
        ? activityService.update(applicationId, id, body)
        : activityService.create(applicationId, body),
    onSuccess: reload,
  });
};

export const useDeleteActivity = (applicationId: number) => {
  const reload = useReloadActivities(applicationId);
  return useMutation({
    mutationFn: (id: number) => activityService.remove(applicationId, id),
    onSuccess: reload,
  });
};
