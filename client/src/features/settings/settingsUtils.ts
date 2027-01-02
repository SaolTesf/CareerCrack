import { toApiBody } from "../../shared/formatters";

export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;

export const validateName = (value: unknown) => {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name) return "This field is required";
  if (name.length > 50) return "Must be 50 characters or fewer";
  return "";
};

export const validateEmail = (value: unknown) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    typeof value === "string" ? value.trim() : "",
  )
    ? ""
    : "Enter a valid email address";

export interface PasswordFields {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

// the server reads no further than this, and counts bytes, as BCrypt does
export const isTooLong = (password: string) =>
  new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES;

export const validatePasswordChange = ({
  currentPassword = "",
  newPassword = "",
  confirmPassword = "",
}: Partial<PasswordFields> = {}) => {
  const errors: Partial<Record<keyof PasswordFields, string>> = {};
  if (!currentPassword) errors.currentPassword = "Enter your current password";
  if (newPassword.length < PASSWORD_MIN_LENGTH)
    errors.newPassword = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  if (isTooLong(newPassword))
    errors.newPassword =
      "Password can be at most 72 characters, or fewer with accents or emoji";
  if (newPassword && newPassword === currentPassword)
    errors.newPassword = "New password must differ from the current password";
  if (confirmPassword !== newPassword)
    errors.confirmPassword = "Passwords do not match";
  return errors;
};

export const profileSaveBody = ({
  firstName,
  lastName,
  email,
}: {
  firstName: string;
  lastName: string;
  email: string;
}) => toApiBody({ firstName, lastName, email });

export const isDeleteConfirmed = (typedUsername: string, username: string) =>
  typedUsername === username;
