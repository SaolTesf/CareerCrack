import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";

const PAGE_SIZE = 100;

// params: { page, size, sortBy, ascending } -> all optional
// Returns a page: { content, number, size, totalElements, totalPages, first, last }
export const problemService = {
  getAll(params) {
    return apiClient.get(`/problems${buildQuery(params)}`);
  },

  // convenience: the logged-in user's problems
  getMine(params) {
    return this.getAll(params);
  },

  async getAllMine() {
    const all = [];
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

  getById(id) {
    return apiClient.get(`/problems/${id}`);
  },

  // { categoryId, title, externalLink?, difficulty?, status?, description?, solution?, code?, codeLanguage?, tags?: string[] }
  create(problem) {
    return apiClient.post("/problems", problem);
  },

  // { category, title, externalLink, difficulty, status, description, solution, code, codeLanguage, tags }
  update(id, problem) {
    return apiClient.put(`/problems/${id}`, problem);
  },

  remove(id) {
    return apiClient.delete(`/problems/${id}`);
  },

  removeTag(problemId, tagName) {
    return apiClient.delete(
      `/problems/${problemId}/tags${buildQuery({ name: tagName })}`,
    );
  },
};
