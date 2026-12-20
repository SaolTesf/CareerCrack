import { apiClient } from "./apiClient";

export const userService = {
  getById(id) {
    return apiClient.get(`/users/${id}`);
  },

  update(id, user) {
    return apiClient.put(`/users/${id}`, user);
  },

  remove(id) {
    return apiClient.delete(`/users/${id}`);
  },

  // useful for live validation on the signup form -> returns boolean
  usernameExists(username) {
    return apiClient.get(
      `/users/username-check/${encodeURIComponent(username)}`,
    );
  },

  emailExists(email) {
    return apiClient.get(`/users/email-check/${encodeURIComponent(email)}`);
  },
};
