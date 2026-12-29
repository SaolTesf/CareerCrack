import React, { useRef, useState } from "react";
import { userService } from "../../services/userService";
import { errorText } from "../../shared/errorText";
import { FieldError } from "../../components/Shared/Shared";
import { PASSWORD_MIN_LENGTH, validatePasswordChange } from "./settingsUtils";

const EMPTY_PASSWORDS = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export const PasswordSection = ({ onNotify }) => {
  const [form, setForm] = useState(EMPTY_PASSWORDS);
  const [show, setShow] = useState({});
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const titleRef = useRef(null);
  const validationErrors = validatePasswordChange(form);

  const setField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setMessage("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setErrors(validationErrors);
    setMessage("");
    if (Object.keys(validationErrors).length) {
      setShowValidation(true);
      return;
    }
    setShowValidation(false);
    setSaving(true);
    try {
      await userService.changePassword(form.currentPassword, form.newPassword);
      onNotify("Password changed", "success");
      titleRef.current?.focus();
    } catch (error) {
      setErrors(error?.fieldErrors || {});
      if (!error?.fieldErrors) setMessage(errorText(error));
    } finally {
      setForm(EMPTY_PASSWORDS);
      setShowValidation(false);
      setSaving(false);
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
        {[
          ["currentPassword", "Current password", "current-password"],
          ["newPassword", "New password", "new-password"],
          ["confirmPassword", "Confirm new password", "new-password"],
        ].map(([field, label, autoComplete]) => (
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
                aria-invalid={Boolean(
                  errors[field] || (showValidation && validationErrors[field]),
                )}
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
            <FieldError
              errors={{
                ...errors,
                [field]:
                  errors[field] ||
                  (showValidation ? validationErrors[field] : ""),
              }}
              name={field}
            />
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
