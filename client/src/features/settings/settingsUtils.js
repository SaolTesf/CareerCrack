import { toApiBody } from "../../shared/formatters";

export const PASSWORD_MIN_LENGTH = 8;

export const validateName = (value) => {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name) return "This field is required";
  if (name.length > 50) return "Must be 50 characters or fewer";
  return "";
};

export const validateEmail = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    typeof value === "string" ? value.trim() : "",
  )
    ? ""
    : "Enter a valid email address";

export const isEmailUnchanged = (value, original) =>
  typeof value === "string" &&
  typeof original === "string" &&
  value.trim().toLowerCase() === original.trim().toLowerCase();

export const validatePasswordChange = ({
  currentPassword = "",
  newPassword = "",
  confirmPassword = "",
} = {}) => {
  const errors = {};
  if (!currentPassword) errors.currentPassword = "Enter your current password";
  if (newPassword.length < PASSWORD_MIN_LENGTH)
    errors.newPassword = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  if (newPassword === currentPassword)
    errors.newPassword = "New password must differ from the current password";
  if (confirmPassword !== newPassword)
    errors.confirmPassword = "Passwords do not match";
  return errors;
};

export const profileSaveBody = ({ firstName, lastName, email }) =>
  toApiBody({ firstName, lastName, email });

export const isDeleteConfirmed = (typedUsername, username) =>
  typedUsername === username;
