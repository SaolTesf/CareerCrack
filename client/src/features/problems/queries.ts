import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiError } from "../../api/client";
import {
  problemService,
  tagService,
  toUpdateBody,
  type Problem,
  type ProblemCreate,
} from "./api";

export const problemKeys = {
  mine: ["problems", "mine"] as const,
  // the problems page: the problems and the tags to suggest, which are read together
  page: ["problems", "page"] as const,
};

// the home page only needs the problems
export const useMyProblems = () =>
  useQuery({
    queryKey: problemKeys.mine,
    queryFn: async () => {
      const all = await problemService.getAllMine();
      return Array.isArray(all) ? all : [];
    },
  });

const fetchPage = async () => {
  const [problems, tags] = await Promise.all([
    problemService.getAllMine(),
    tagService.getAll(),
  ]);
  return { problems, tags: tags.map((tag) => tag.name) };
};
type PageData = Awaited<ReturnType<typeof fetchPage>>;

export const useProblemPage = () => {
  const query = useQuery({ queryKey: problemKeys.page, queryFn: fetchPage });
  return {
    problems: query.data?.problems ?? [],
    tags: query.data?.tags ?? [],
    loading: query.isPending,
    failure: query.error,
  };
};

// changes the problems on screen, without asking the server for them again
const useProblemCache = () => {
  const queryClient = useQueryClient();
  const current = () =>
    queryClient.getQueryData<PageData>(problemKeys.page)?.problems ?? [];
  const change = (edit: (problems: Problem[]) => Problem[]) => {
    queryClient.setQueryData<PageData>(problemKeys.page, (page) => ({
      tags: page?.tags ?? [],
      problems: edit(page?.problems ?? []),
    }));
  };
  const replace = (problem: Problem, id: number) =>
    change((list) => list.map((p) => (p.id === id ? problem : p)));
  const drop = (id: number) =>
    change((list) => list.filter((p) => p.id !== id));
  // a saved problem may bring new tags to suggest; if they cannot be read, the old ones stay
  const readTags = async () => {
    try {
      const tags = await tagService.getAll();
      queryClient.setQueryData<PageData>(
        problemKeys.page,
        (page) => page && { ...page, tags: tags.map((tag) => tag.name) },
      );
    } catch {
      /* the saved problem is what matters */
    }
  };
  return { current, change, replace, drop, readTags };
};

export const useCreateProblem = () => {
  const { change } = useProblemCache();
  return useMutation({
    mutationFn: (problem: ProblemCreate) => problemService.create(problem),
    onSuccess: (created) => change((list) => [created, ...list]),
  });
};

// The change shows at once. A refusal takes it back, and a problem that is gone leaves the list.
export const useUpdateProblem = () => {
  const { current, replace, drop, readTags } = useProblemCache();
  return useMutation({
    mutationFn: (next: Problem) =>
      problemService.update(next.id, toUpdateBody(next)),
    onMutate: (next) => {
      const before = current().find((p) => p.id === next.id);
      replace(next, next.id);
      return { before };
    },
    onSuccess: (saved, next) => {
      replace(saved, next.id);
      void readTags();
    },
    onError: (error: ApiError, next, context) => {
      if (error.status === 404) drop(next.id);
      else if (context?.before) replace(context.before, next.id);
    },
  });
};

export const useDeleteProblem = () => {
  const { current, change, drop } = useProblemCache();
  return useMutation({
    mutationFn: (id: number) => problemService.remove(id),
    onMutate: (id) => {
      const before = current();
      drop(id);
      return { before };
    },
    onError: (error: ApiError, _id, context) => {
      // one that is gone already stays gone
      if (error.status !== 404 && context) change(() => context.before);
    },
  });
};

export const useRemoveTag = () => {
  const { current, replace, drop, readTags } = useProblemCache();
  return useMutation({
    mutationFn: ({ id, tag }: { id: number; tag: string }) =>
      problemService.removeTag(id, tag),
    onMutate: ({ id, tag }) => {
      const before = current().find((p) => p.id === id);
      if (before)
        replace(
          { ...before, tags: (before.tags ?? []).filter((t) => t !== tag) },
          id,
        );
      return { before };
    },
    onSuccess: (saved, { id }) => {
      replace(saved, id);
      void readTags();
    },
    onError: async (error: ApiError, { id }, context) => {
      if (error.status !== 404) {
        if (context?.before) replace(context.before, id);
        return;
      }
      // either the tag or the whole problem is gone: see which
      try {
        replace(await problemService.getById(id), id);
      } catch {
        drop(id);
      }
    },
  });
};
