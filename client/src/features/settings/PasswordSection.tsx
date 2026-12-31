import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { ApiError, FieldErrors } from "../../api/client";
import { errorText } from "../../shared/errorText";
import { FieldError } from "../../shared/ui/Shared";
import { useChangePassword } from "./queries";
import {
  isTooLong,
  PASSWORD_MIN_LENGTH,
  validatePasswordChange,
  type PasswordFields,
} from "./settingsUtils";

const EMPTY_PASSWORDS: PasswordFields = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const FIELDS: [keyof PasswordFields, string, string][] = [
  ["currentPassword", "Current password", "current-password"],
  ["newPassword", "New password", "new-password"],
  ["confirmPassword", "Confirm new password", "new-password"],
];

export const PasswordSection = ({
  onNotify,
}: {
  onNotify: (message: string, type?: "error" | "success") => void;
}) => {
  const [form, setForm] = useState(EMPTY_PASSWORDS);
  const [show, setShow] = useState<Partial<Record<string, boolean>>>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [showValidation, setShowValidation] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const changePassword = useChangePassword();
  const saving = changePassword.isPending;
  const validationErrors = validatePasswordChange(form);
  // a password that is too long turns the button off, so the reason is shown while it is typed
  const errorFor = (field: keyof PasswordFields) =>
    errors[field] ||
    (showValidation || (field === "newPassword" && isTooLong(form.newPassword))
      ? (validationErrors[field] ?? "")
      : "");

  const setField =
    (field: keyof PasswordFields) => (event: ChangeEvent<HTMLInputElement>) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
      setErrors((current) => ({ ...current, [field]: "" }));
      setMessage("");
    };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setErrors(validationErrors as FieldErrors);
    setMessage("");
    if (Object.keys(validationErrors).length) {
      setShowValidation(true);
      return;
    }
    setShowValidation(false);
    try {
      await changePassword.mutateAsync({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      onNotify("Password changed", "success");
      titleRef.current?.focus();
    } catch (error) {
      const { fieldErrors } = error as ApiError;
      setErrors(fieldErrors || {});
      if (!fieldErrors) setMessage(errorText(error));
    } finally {
      changePassword.reset();
      setForm(EMPTY_PASSWORDS);
      setShowValidation(false);
    }
  };

  return (
    <section
      className="st-card"
      id="password"
      aria-labelledby="st-password-title"
    >
      <h2 id="st-password-title" ref={titleRef} tabIndex={-1}>
        Password
      </h2>
      <form className="st-form st-password-form" onSubmit={submit} noValidate>
        {FIELDS.map(([field, label, autoComplete]) => (
          <label key={field}>
            {label}
            <span className="st-password-control">
              <input
                id={`st-${field}`}
                type={show[field] ? "text" : "password"}
                autoComplete={autoComplete}
                minLength={
                  field === "currentPassword" ? undefined : PASSWORD_MIN_LENGTH
                }
                value={form[field]}
                onChange={setField(field)}
                aria-invalid={Boolean(errorFor(field))}
              />
              <button
                type="button"
                className="st-button"
                aria-label={`${show[field] ? "Hide" : "Show"} ${label.toLowerCase()}`}
                onClick={() =>
                  setShow((current) => ({
                    ...current,
                    [field]: !current[field],
                  }))
                }
              >
                {show[field] ? "Hide" : "Show"}
              </button>
            </span>
            <FieldError errors={{ [field]: errorFor(field) }} name={field} />
          </label>
        ))}
        {message ? (
          <p className="st-inline-error" role="alert">
            {message}
          </p>
        ) : null}
        <div className="st-form-actions">
          <button
            type="submit"
            className="st-button st-primary"
            disabled={saving || Object.keys(validationErrors).length > 0}
          >
            {saving ? "Changing…" : "Change password"}
          </button>
        </div>
      </form>
      <p className="st-note">
        You will stay signed in on this device and be signed out on all others.
      </p>
    </section>
  );
};
