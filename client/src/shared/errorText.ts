import type { ApiError } from "../api/client";

type Failure =
  Partial<Pick<ApiError, "message" | "fieldErrors">> | null | undefined;

// for forms and settings: the server's message and its message for each field
export const errorText = (error: unknown) => {
  const failure = error as Failure;
  const fieldMessages = Object.entries(failure?.fieldErrors || {}).map(
    ([field, message]) => `${field}: ${message}`,
  );
  return (
    [failure?.message, ...fieldMessages]
      .filter((message) => typeof message === "string" && message.trim())
      .join("; ") || "Something went wrong"
  );
};

// for the tracker pages, which show the messages for single fields next to them
export const errorMessage = (error: unknown) =>
  (error as Failure)?.message || "Something went wrong. Please try again.";
