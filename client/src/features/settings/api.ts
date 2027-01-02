import { apiClient } from "../../api/client";
import type { User } from "../auth/api";

// A profile update never changes the username or the password. The current
// password goes along only to change the email address.
export interface ProfileBody {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  currentPassword?: string;
}

export const userService = {
  getById(id: number) {
    return apiClient.get<User>(`/users/${id}`);
  },

  update(
    id: number,
    { firstName, lastName, email, currentPassword }: ProfileBody,
  ) {
    return apiClient.put<User>(`/users/${id}`, {
      firstName,
      lastName,
      email,
      currentPassword,
    });
  },

  // the change ends every earlier login, so this device carries on with the new token
  async changePassword(currentPassword: string, newPassword: string) {
    const sentWith = localStorage.getItem("authToken");
    const data = await apiClient.put<{ token?: string } | null>(
      "/users/me/password",
      { currentPassword, newPassword },
    );
    // not if this browser has signed out, or in again, since the request left
    if (data?.token && localStorage.getItem("authToken") === sentWith)
      localStorage.setItem("authToken", data.token);
  },

  // a POST, because some proxies drop the body of a DELETE request
  remove(password: string) {
    return apiClient.post<void>("/users/me/delete", { password });
  },
};
