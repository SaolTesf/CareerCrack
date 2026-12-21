export const errorText = (error) => {
  const fieldMessages = Object.entries(error?.fieldErrors || {}).map(
    ([field, message]) => `${field}: ${message}`,
  );
  return (
    [error?.message, ...fieldMessages]
      .filter((message) => typeof message === "string" && message.trim())
      .join("; ") || "Something went wrong"
  );
};
