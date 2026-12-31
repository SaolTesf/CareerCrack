import { useState, type ChangeEvent, type FormEvent } from "react";
import type { ApiError, FieldErrors } from "../../api/client";
import { errorText } from "../../shared/errorText";
import { FieldError } from "../../shared/ui/Shared";
import type { User } from "../auth/api";
import { useEmailCheck, useProfile, useSaveProfile } from "./queries";
import {
  isEmailUnchanged,
  profileSaveBody,
  validateEmail,
  validateName,
} from "./settingsUtils";

type Notify = (message: string, type?: "error" | "success") => void;
type UpdateUser = (partial: Partial<User>) => void;

const fieldsOf = (profile: Partial<User> | null) => ({
  firstName: profile?.firstName || "",
  lastName: profile?.lastName || "",
  email: profile?.email || "",
  username: profile?.username || "",
});
type Fields = ReturnType<typeof fieldsOf>;

const ProfileForm = ({
  userId,
  initial,
  updateUser,
  onNotify,
}: {
  userId: number;
  initial: Fields;
  updateUser: UpdateUser;
  onNotify: Notify;
}) => {
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const save = useSaveProfile();
  const saving = save.isPending;

  const validationErrors = {
    firstName: validateName(form.firstName),
    lastName: validateName(form.lastName),
    email: validateEmail(form.email),
  };
  const dirty =
    form.firstName !== saved.firstName ||
    form.lastName !== saved.lastName ||
    form.email !== saved.email;
  const emailCheck = useEmailCheck(
    !form.email ||
      validationErrors.email ||
      isEmailUnchanged(form.email, saved.email)
      ? null
      : form.email.trim(),
  );

  const change =
    (field: keyof Fields) => (event: ChangeEvent<HTMLInputElement>) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
      setServerErrors((current) => ({ ...current, [field]: "" }));
    };

  const reset = () => {
    setForm(saved);
    setServerErrors({});
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setServerErrors({});
    try {
      const updated = await save.mutateAsync({
        id: userId,
        body: profileSaveBody(form),
      });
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
      const { fieldErrors } = error as ApiError;
      if (fieldErrors) setServerErrors(fieldErrors);
      else onNotify(errorText(error));
    }
  };

  const formIsValid =
    !validationErrors.firstName &&
    !validationErrors.lastName &&
    !validationErrors.email;

  return (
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
            validationErrors.email || emailCheck.taken || serverErrors.email,
          )}
        />
        <FieldError
          errors={{
            ...validationErrors,
            ...serverErrors,
            email:
              serverErrors.email ||
              (emailCheck.taken ? "That email is already in use" : ""),
          }}
          name="email"
        />
        {emailCheck.checking ? <small>Checking email…</small> : null}
        {emailCheck.failure ? (
          <small className="st-inline-error" role="alert">
            {errorText(emailCheck.failure)}
          </small>
        ) : null}
      </label>
      <label>
        Username
        <input id="st-username" type="text" value={form.username} readOnly />
        <small>
          Your username identifies your login and can&apos;t be changed here.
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
            !dirty ||
            !formIsValid ||
            emailCheck.taken ||
            emailCheck.checking ||
            saving
          }
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
};

export const ProfileSection = ({
  user,
  updateUser,
  onNotify,
}: {
  user: User | null;
  updateUser: UpdateUser;
  onNotify: Notify;
}) => {
  const { profile, failure, reload } = useProfile(user?.id);

  return (
    <section
      className="st-card"
      id="profile"
      aria-labelledby="st-profile-title"
    >
      <h2 id="st-profile-title">Profile</h2>
      {user && profile !== undefined ? (
        <ProfileForm
          userId={user.id}
          initial={fieldsOf(profile)}
          updateUser={updateUser}
          onNotify={onNotify}
        />
      ) : failure ? (
        <div className="st-error" role="alert">
          <span>{errorText(failure)}</span>
          <button type="button" className="st-button" onClick={reload}>
            Try again
          </button>
        </div>
      ) : (
        <div
          className="st-skeleton"
          aria-label="Loading profile"
          aria-busy="true"
        />
      )}
    </section>
  );
};
