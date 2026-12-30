import { apiClient } from "../../api/client";

export const problemResourceService = {
  // { problemId, url, resourceType?, description? }
  create(resource) {
    if (!/^https?:\/\/\S+$/i.test(resource?.url || "")) {
      const error = new Error(
        "Resource link must start with http:// or https://",
      );
      error.fieldErrors = { url: error.message };
      return Promise.reject(error);
    }
    return apiClient.post("/problem-resources", resource);
  },
};
