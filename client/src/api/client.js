const API_BASE_URL = import.meta.env.VITE_API_KEY;

const resetSession = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:unauthorized"));
  }
};

const responseError = (response, data) => {
  const message =
    data?.message ||
    (response.status === 413
      ? "The file is too large (limit 10 MB)."
      : response.status >= 500
        ? "Something went wrong. Please try again."
        : response.statusText || "Something went wrong.");
  const error = new Error(message);
  error.status = response.status;
  error.fieldErrors = data?.fieldErrors || null;
  return error;
};

const filenameFromDisposition = (header) => {
  if (!header) return null;
  const utf8 = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8) {
    try {
      return decodeURIComponent(utf8[1].replace(/^"|"$/g, ""));
    } catch {
      return utf8[1];
    }
  }
  return header.match(/filename="?([^";]+)"?/i)?.[1] || null;
};

export const apiClient = {
  async request(endpoint, options = {}) {
    const { skipAuth, responseType, ...rest } = options;
    const headers = { ...rest.headers };
    const isForm =
      typeof FormData !== "undefined" && rest.body instanceof FormData;
    if (!isForm && !headers["Content-Type"])
      headers["Content-Type"] = "application/json";
    const config = { ...rest, headers };
    const token = localStorage.getItem("authToken");
    if (token && !skipAuth) config.headers.Authorization = `Bearer ${token}`;

    const response = await fetch(API_BASE_URL + endpoint, config);
    if (!response.ok) {
      const raw = await response.text().catch(() => "");
      let data = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch {
        /* Security errors may not be JSON. */
      }
      // a refusal of a token that has since been replaced says nothing about the current login
      const current = token === localStorage.getItem("authToken");
      if (response.status === 401 && !skipAuth && current) resetSession();
      throw responseError(response, data);
    }

    if (response.status === 204 || responseType === "blob") {
      if (responseType === "blob") {
        return {
          blob: await response.blob(),
          filename: filenameFromDisposition(
            response.headers.get("Content-Disposition"),
          ),
        };
      }
      return null;
    }
    const raw = await response.text();
    if (!raw) return null;
    if (responseType === "text") return raw;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  },

  get(endpoint, options) {
    return this.request(endpoint, { method: "GET", ...options });
  },
  getBlob(endpoint, options) {
    return this.request(endpoint, {
      method: "GET",
      ...options,
      responseType: "blob",
    });
  },
  post(endpoint, body, options) {
    return this.request(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
      ...options,
    });
  },
  postForm(endpoint, formData, options) {
    const headers = { ...options?.headers };
    delete headers["Content-Type"];
    delete headers["content-type"];
    return this.request(endpoint, {
      method: "POST",
      body: formData,
      ...options,
      headers,
    });
  },
  put(endpoint, body, options) {
    return this.request(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
      ...options,
    });
  },
  patch(endpoint, body, options) {
    return this.request(endpoint, {
      method: "PATCH",
      body: JSON.stringify(body),
      ...options,
    });
  },
  delete(endpoint, options) {
    return this.request(endpoint, { method: "DELETE", ...options });
  },
};
