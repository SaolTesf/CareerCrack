import { startTransition, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ApiError } from "../../api/client";
import { errorText } from "../../shared/errorText";
import { FieldError, Modal } from "../../shared/ui/Shared";
import type { User } from "../auth/api";
import { useDeleteAccount } from "./queries";
import { isDeleteConfirmed } from "./settingsUtils";

export const DangerZone = ({
  user,
  logout,
  downloadBackup,
  backupLoading,
  onNotify,
}: {
  user: User | null;
  logout: () => void;
  downloadBackup: () => void;
  backupLoading: boolean;
  onNotify: (message: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [typedUsername, setTypedUsername] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const modalRoot = useRef<HTMLDivElement>(null);
  const deleteTrigger = useRef<HTMLButtonElement>(null);
  const deletion = useDeleteAccount();
  const deleting = deletion.isPending;

  useEffect(() => {
    if (!open) return undefined;
    const root = modalRoot.current;
    const trigger = deleteTrigger.current;
    root?.querySelector("input")?.focus();
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !root) return;
      const controls = [
        ...root.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), a[href], select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ];
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", trapFocus);
    return () => {
      document.removeEventListener("keydown", trapFocus);
      trigger?.focus();
    };
  }, [open]);

  const close = () => {
    if (deleting) return;
    setOpen(false);
    setTypedUsername("");
    setPassword("");
    setPasswordError("");
    setError("");
  };

  const removeUserData = (userId: number) => {
    try {
      const suffix = `.${userId}`;
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index);
        if (key?.startsWith("careercrack.") && key.endsWith(suffix))
          localStorage.removeItem(key);
      }
    } catch {
      onNotify(
        "The account was deleted, but device-only settings could not be cleared.",
      );
    }
  };

  const deleteAccount = async () => {
    if (!user) return;
    setError("");
    setPasswordError("");
    try {
      await deletion.mutateAsync(password);
      removeUserData(user.id);
      // in one step, so that the message reaches the login page (see AuthContext)
      startTransition(() => {
        logout();
        navigate("/login", {
          replace: true,
          state: { message: "Your account was deleted" },
        });
      });
    } catch (failure) {
      const { status, fieldErrors } = failure as ApiError;
      if (fieldErrors?.password) {
        setPasswordError(fieldErrors.password);
        return;
      }
      const message =
        status === 401 || status === 404
          ? "We couldn't delete the account. Please log in again and retry."
          : errorText(failure);
      if (status === 401) {
        navigate("/login", { replace: true, state: { message } });
      } else {
        setError(message);
      }
    } finally {
      deletion.reset();
      setPassword("");
    }
  };

  return (
    <section
      className="st-card st-danger-card"
      id="danger-zone"
      aria-labelledby="st-danger-title"
    >
      <h2 id="st-danger-title">Danger zone</h2>
      <p>
        Deleting your account permanently removes your profile, problems,
        applications, companies, contacts, events, notes, documents and imports.
        This cannot be undone.
      </p>
      <button
        ref={deleteTrigger}
        type="button"
        className="st-button st-danger-button"
        onClick={() => setOpen(true)}
      >
        Delete my account
      </button>
      {open ? (
        <div ref={modalRoot}>
          <Modal title="Delete your account?" onClose={close}>
            <div className="st-modal-content">
              <p>
                Deleting your account permanently removes your profile,
                problems, applications, companies, contacts, events, notes,
                documents and imports. This cannot be undone.
              </p>
              <button
                type="button"
                className="st-button"
                onClick={downloadBackup}
                disabled={backupLoading || deleting}
              >
                {backupLoading ? "Downloading…" : "Download a backup first"}
              </button>
              <label>
                Type your username to confirm
                <input
                  type="text"
                  autoComplete="off"
                  value={typedUsername}
                  onChange={(event) => setTypedUsername(event.target.value)}
                  aria-label="Type your username to confirm account deletion"
                />
              </label>
              {/* so that a password manager does not take the box above for the username and fill it in */}
              <input
                type="text"
                autoComplete="username"
                value={user?.username ?? ""}
                readOnly
                hidden
              />
              <label>
                Your password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setPasswordError("");
                  }}
                  aria-invalid={Boolean(passwordError)}
                />
                <FieldError
                  errors={{ password: passwordError }}
                  name="password"
                />
              </label>
              {error ? (
                <p className="st-inline-error" role="alert">
                  {error}
                </p>
              ) : null}
              <div className="st-form-actions">
                <button
                  type="button"
                  className="st-button"
                  onClick={close}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="st-button st-danger-button"
                  onClick={deleteAccount}
                  disabled={
                    deleting ||
                    !password ||
                    !isDeleteConfirmed(typedUsername, user?.username || "")
                  }
                >
                  {deleting ? "Deleting…" : "Delete"}
                </button>
              </div>
            </div>
          </Modal>
        </div>
      ) : null}
    </section>
  );
};
