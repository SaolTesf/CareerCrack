import { apiClient } from "./apiClient";

export const userService = {
  getById(id) {
    return apiClient.get(`/users/${id}`);
  },

  // Profile updates intentionally contain no username or password fields.
  update(id, { firstName, lastName, email }) {
    return apiClient.put(`/users/${id}`, { firstName, lastName, email });
  },

  changePassword(currentPassword, newPassword) {
    return apiClient.put("/users/me/password", {
      currentPassword,
      newPassword,
    });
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
