import { apiClient, type Page } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

export interface Problem {
  id: number;
  categoryName: string;
  title: string;
  externalLink: string | null;
  difficulty: string | null;
  status: string;
  description: string | null;
  solution: string | null;
  code: string | null;
  codeLanguage: string | null;
  tags?: string[];
  updatedAt: string;
}

export interface ProblemCreate {
  categoryId: number;
  title: string;
  difficulty: string;
  status: string;
  tags: string[];
}

// PUT replaces the whole record, so every field is sent
export interface ProblemUpdate {
  category: string;
  title: string;
  externalLink: string | null;
  difficulty: string | null;
  status: string;
  description: string | null;
  solution: string | null;
  code: string | null;
  codeLanguage: string | null;
  tags?: string[];
}

export const toUpdateBody = (p: Problem): ProblemUpdate => ({
  category: p.categoryName,
  title: p.title,
  externalLink: p.externalLink,
  difficulty: p.difficulty,
  status: p.status,
  description: p.description,
  solution: p.solution,
  code: p.code,
  codeLanguage: p.codeLanguage,
  ...(Array.isArray(p.tags) ? { tags: p.tags } : {}),
});

const PAGE_SIZE = 100;

export const problemService = {
  getAll(params: {
    page?: number;
    size?: number;
    sortBy?: string;
    ascending?: boolean;
  }) {
    return apiClient.get<Page<Problem>>(`/problems${buildQuery(params)}`);
  },
  // every problem of the user, one page after another
  async getAllMine() {
    const all: Problem[] = [];
    let page = 0;
    while (true) {
      const result = await this.getAll({
        page,
        size: PAGE_SIZE,
        sortBy: "id",
        ascending: false,
      });
      all.push(...(result.content ?? []));
      if (
        result.last === true ||
        (typeof result.totalPages === "number" && page + 1 >= result.totalPages)
      )
        break;
      page += 1;
    }
    return all;
  },
  getById(id: number) {
    return apiClient.get<Problem>(`/problems/${id}`);
  },
  create(problem: ProblemCreate) {
    return apiClient.post<Problem>("/problems", problem);
  },
  update(id: number, problem: ProblemUpdate) {
    return apiClient.put<Problem>(`/problems/${id}`, problem);
  },
  remove(id: number) {
    return apiClient.delete<void>(`/problems/${id}`);
  },
  removeTag(problemId: number, tagName: string) {
    return apiClient.delete<Problem>(
      `/problems/${problemId}/tags${buildQuery({ name: tagName })}`,
    );
  },
};

export const tagService = {
  getAll() {
    return apiClient.get<{ id: number; name: string }[]>("/tags");
  },
};
