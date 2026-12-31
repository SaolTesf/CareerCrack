import { apiClient } from "../../api/client";

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
}

export interface Credentials {
  identifier: string;
  password: string;
}

export interface Registration {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  plainPassword: string;
}

export interface AuthAnswer {
  token: string;
  user: User;
}

// keeps the login this browser was given
const remember = (data: AuthAnswer) => {
  if (data.token) {
    localStorage.setItem("authToken", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
  }
  return data;
};

// forgets the login in this browser only
const clearSession = () => {
  localStorage.removeItem("authToken");
  localStorage.removeItem("user");
};

export const authService = {
  async login(credentials: Credentials) {
    return remember(
      await apiClient.post<AuthAnswer>("/auth/login", credentials, {
        skipAuth: true,
      }),
    );
  },

  async register(userData: Registration) {
    return remember(
      await apiClient.post<AuthAnswer>("/auth/register", userData, {
        skipAuth: true,
      }),
    );
  },

  clearSession,

  // ends the login on the server too; this browser is cleared even if that call fails
  logout() {
    const token = localStorage.getItem("authToken");
    clearSession();
    if (!token) return;
    apiClient
      .request("/auth/logout", {
        method: "POST",
        // sent by hand, so that a refusal does not start the signed-out handling again
        skipAuth: true,
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      })
      .catch(() => {});
  },

  getCurrentUser(): User | null {
    const user = localStorage.getItem("user");
    return user !== "undefined" ? JSON.parse(user ?? "null") : null;
  },

  isAuthenticated() {
    return !!localStorage.getItem("authToken");
  },
};
