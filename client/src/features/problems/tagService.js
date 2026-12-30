import { apiClient } from "../../api/client";

export const tagService = {
  // [{ id, name }]
  getAll() {
    return apiClient.get("/tags");
  },
};
