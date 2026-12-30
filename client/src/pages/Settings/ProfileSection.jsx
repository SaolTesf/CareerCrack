import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { userService } from "../../services/userService";
import { errorText } from "../../shared/errorText";
import { FieldError } from "../../components/Shared/Shared";
import {
  isEmailUnchanged,
  profileSaveBody,
  validateEmail,
  validateName,
} from "./settingsUtils";

const EMPTY_PROFILE = { firstName: "", lastName: "", email: "", username: "" };

export const ProfileSection = ({ user, updateUser, onNotify }) => {
  const [form, setForm] = useState(EMPTY_PROFILE);
  const [saved, setSaved] = useState(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [emailTaken, setEmailTaken] = useState(false);
  const [emailCheckError, setEmailCheckError] = useState("");
  const [checkingEmail, setCheckingEmail] = useState(false);
  const requestId = useRef(0);
  const emailCheckId = useRef(0);

  const userId = user?.id;
  const load = useCallback(async () => {
    const requestIdAtStart = ++requestId.current;
    setLoading(true);
    setLoadError("");
    try {
      if (!userId) throw new Error("Your profile could not be identified.");
      const profile = await userService.getById(userId);
      if (requestId.current !== requestIdAtStart) return;
      const next = {
        firstName: profile?.firstName || "",
        lastName: profile?.lastName || "",
        email: profile?.email || "",
        username: profile?.username || "",
      };
      setForm(next);
      setSaved(next);
    } catch (error) {
      if (requestId.current === requestIdAtStart)
        setLoadError(errorText(error));
    } finally {
      if (requestId.current === requestIdAtStart) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  const validationErrors = useMemo(
    () => ({
      firstName: validateName(form.firstName),
      lastName: validateName(form.lastName),
      email: validateEmail(form.email),
    }),
    [form],
  );
  const dirty =
    form.firstName !== saved.firstName ||
    form.lastName !== saved.lastName ||
    form.email !== saved.email;

  useEffect(() => {
    const currentCheck = ++emailCheckId.current;
    setEmailTaken(false);
    setEmailCheckError("");
    if (
      !form.email ||
      validationErrors.email ||
      isEmailUnchanged(form.email, saved.email)
    ) {
      setCheckingEmail(false);
      return undefined;
    }
    const timer = setTimeout(async () => {
      setCheckingEmail(true);
      try {
        const taken = await userService.emailExists(form.email.trim());
        if (emailCheckId.current === currentCheck)
          setEmailTaken(Boolean(taken));
      } catch (error) {
        if (emailCheckId.current === currentCheck)
          setEmailCheckError(errorText(error));
      } finally {
        if (emailCheckId.current === currentCheck) setCheckingEmail(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [form.email, saved.email, validationErrors.email]);

  const change = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setServerErrors((current) => ({ ...current, [field]: "" }));
  };

  const reset = () => {
    setForm(saved);
    setServerErrors({});
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setServerErrors({});
    try {
      const updated = await userService.update(user.id, profileSaveBody(form));
      const next = {
        firstName: updated.firstName,
        lastName: updated.lastName,
        email: updated.email,
        username: updated.username,
      };
      setForm(next);
      setSaved(next);
      updateUser({
        firstName: next.firstName,
        lastName: next.lastName,
        email: next.email,
      });
      onNotify("Profile saved", "success");
    } catch (error) {
      if (error?.fieldErrors) setServerErrors(error.fieldErrors);
      else onNotify(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  const formIsValid =
    !validationErrors.firstName &&
    !validationErrors.lastName &&
    !validationErrors.email;

  return (
    <section
      className="st-card"
      id="profile"
      aria-labelledby="st-profile-title"
    >
      <h2 id="st-profile-title">Profile</h2>
      {loading ? (
        <div
          className="st-skeleton"
          aria-label="Loading profile"
          aria-busy="true"
        />
      ) : loadError ? (
        <div className="st-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="st-button" onClick={load}>
            Try again
          </button>
        </div>
      ) : (
        <form className="st-form" onSubmit={submit} noValidate>
          <label>
            First name
            <input
              id="st-first-name"
              type="text"
              autoComplete="given-name"
              value={form.firstName}
              onChange={change("firstName")}
              aria-invalid={Boolean(
                validationErrors.firstName || serverErrors.firstName,
              )}
            />
            <FieldError
              errors={{ ...validationErrors, ...serverErrors }}
              name="firstName"
            />
          </label>
          <label>
            Last name
            <input
              id="st-last-name"
              type="text"
              autoComplete="family-name"
              value={form.lastName}
              onChange={change("lastName")}
              aria-invalid={Boolean(
                validationErrors.lastName || serverErrors.lastName,
              )}
            />
            <FieldError
              errors={{ ...validationErrors, ...serverErrors }}
              name="lastName"
            />
          </label>
          <label>
            Email
            <input
              id="st-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={change("email")}
              aria-invalid={Boolean(
                validationErrors.email || emailTaken || serverErrors.email,
              )}
            />
            <FieldError
              errors={{
                ...validationErrors,
                ...serverErrors,
                email:
                  serverErrors.email ||
                  (emailTaken ? "That email is already in use" : ""),
              }}
              name="email"
            />
            {checkingEmail ? <small>Checking email…</small> : null}
            {emailCheckError ? (
              <small className="st-inline-error" role="alert">
                {emailCheckError}
              </small>
            ) : null}
          </label>
          <label>
            Username
            <input
              id="st-username"
              type="text"
              value={form.username}
              readOnly
            />
            <small>
              Your username identifies your login and can&apos;t be changed
              here.
            </small>
          </label>
          <div className="st-form-actions">
            <button
              type="button"
              className="st-button"
              onClick={reset}
              disabled={!dirty || saving}
            >
              Reset
            </button>
            <button
              type="submit"
              className="st-button st-primary"
              disabled={
                !dirty || !formIsValid || emailTaken || checkingEmail || saving
              }
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
