const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export type FieldErrors = Record<string, string>;

/** A request the server refused: what to show, the HTTP status, and messages for single fields. */
export class ApiError extends Error {
  status: number;
  fieldErrors: FieldErrors | null;

  constructor(
    message: string,
    status: number,
    fieldErrors: FieldErrors | null,
  ) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export interface Download {
  blob: Blob;
  filename: string | null;
}

/** A page of a list, as the server sends it. */
export interface Page<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface RequestOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  // send no token, and do not sign out over a refusal
  skipAuth?: boolean;
  responseType?: "blob" | "text";
}

const resetSession = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:unauthorized"));
  }
};

const responseError = (
  response: Response,
  data: { message?: string; fieldErrors?: FieldErrors } | null,
) => {
  const message =
    data?.message ||
    (response.status === 413
      ? "The file is too large (limit 10 MB)."
      : response.status >= 500
        ? "Something went wrong. Please try again."
        : response.statusText || "Something went wrong.");
  return new ApiError(message, response.status, data?.fieldErrors || null);
};

const filenameFromDisposition = (header: string | null) => {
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
  async request<T = unknown>(
    endpoint: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const { skipAuth, responseType, ...rest } = options;
    const headers: Record<string, string> = { ...rest.headers };
    const isForm =
      typeof FormData !== "undefined" && rest.body instanceof FormData;
    if (!isForm && !headers["Content-Type"])
      headers["Content-Type"] = "application/json";
    // so that the server dates things by the user's day rather than its own
    const timeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timeZone) headers["X-Time-Zone"] = timeZone;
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
        } as T;
      }
      return null as T;
    }
    const raw = await response.text();
    if (!raw) return null as T;
    if (responseType === "text") return raw as T;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as T;
    }
  },

  get<T = unknown>(endpoint: string, options?: RequestOptions) {
    return this.request<T>(endpoint, { method: "GET", ...options });
  },
  getBlob(endpoint: string, options?: RequestOptions) {
    return this.request<Download>(endpoint, {
      method: "GET",
      ...options,
      responseType: "blob",
    });
  },
  post<T = unknown>(
    endpoint: string,
    body?: unknown,
    options?: RequestOptions,
  ) {
    return this.request<T>(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
      ...options,
    });
  },
  postForm<T = unknown>(
    endpoint: string,
    formData: FormData,
    options?: RequestOptions,
  ) {
    const headers = { ...options?.headers };
    delete headers["Content-Type"];
    delete headers["content-type"];
    return this.request<T>(endpoint, {
      method: "POST",
      body: formData,
      ...options,
      headers,
    });
  },
  put<T = unknown>(endpoint: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
      ...options,
    });
  },
  patch<T = unknown>(
    endpoint: string,
    body?: unknown,
    options?: RequestOptions,
  ) {
    return this.request<T>(endpoint, {
      method: "PATCH",
      body: JSON.stringify(body),
      ...options,
    });
  },
  delete<T = null>(endpoint: string, options?: RequestOptions) {
    return this.request<T>(endpoint, { method: "DELETE", ...options });
  },
};
