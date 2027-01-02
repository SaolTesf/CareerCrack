import { useState, type ChangeEvent, type FormEvent } from "react";
import type { ApiError, FieldErrors } from "../../api/client";
import { errorText } from "../../shared/errorText";
import { FieldError } from "../../shared/ui/Shared";
import type { User } from "../auth/api";
import { useProfile, useSaveProfile } from "./queries";
import { profileSaveBody, validateEmail, validateName } from "./settingsUtils";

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
  const [password, setPassword] = useState("");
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
  // the address signs the account in, so the server asks for the password to change it
  const newAddress =
    form.email.trim().toLowerCase() !== saved.email.toLowerCase();

  const change =
    (field: keyof Fields) => (event: ChangeEvent<HTMLInputElement>) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
      setServerErrors((current) => ({ ...current, [field]: "" }));
      if (
        field === "email" &&
        event.target.value.trim().toLowerCase() === saved.email.toLowerCase()
      )
        setPassword("");
    };

  const reset = () => {
    setForm(saved);
    setServerErrors({});
    setPassword("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setServerErrors({});
    if (newAddress && !password) {
      setServerErrors({
        currentPassword: "Enter your password to change your email address",
      });
      return;
    }
    try {
      const updated = await save.mutateAsync({
        id: userId,
        // added after the trimming of the other fields: spaces are part of it
        body: {
          ...profileSaveBody(form),
          ...(newAddress && { currentPassword: password }),
        },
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
      // asked for a password this form did not think it needed: its address is out of date
      if (fieldErrors?.currentPassword && !newAddress)
        onNotify("Your email address was changed elsewhere. Reload the page.");
      else if (fieldErrors) setServerErrors(fieldErrors);
      else onNotify(errorText(error));
    } finally {
      save.reset();
      setPassword("");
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
          aria-invalid={Boolean(validationErrors.email || serverErrors.email)}
        />
        <FieldError
          errors={{ ...validationErrors, ...serverErrors }}
          name="email"
        />
      </label>
      <label>
        Username
        <input
          id="st-username"
          type="text"
          autoComplete="username"
          value={form.username}
          readOnly
        />
        <small>
          Your username identifies your login and can&apos;t be changed here.
        </small>
      </label>
      {newAddress ? (
        // after the username, so that a password manager does not fill the email box as one
        <label>
          Your password
          <input
            id="st-email-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setServerErrors((current) => ({
                ...current,
                currentPassword: "",
              }));
            }}
            aria-invalid={Boolean(serverErrors.currentPassword)}
          />
          <small>Needed to change your email address.</small>
          <FieldError errors={serverErrors} name="currentPassword" />
        </label>
      ) : null}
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
          disabled={!dirty || !formIsValid || saving}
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
