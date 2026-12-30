import { startTransition, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { userService } from "./userService";
import { errorText } from "../../shared/errorText";
import { Modal } from "../../shared/ui/Shared";
import { isDeleteConfirmed } from "./settingsUtils";

export const DangerZone = ({
  user,
  logout,
  downloadBackup,
  backupLoading,
  onNotify,
}) => {
  const [open, setOpen] = useState(false);
  const [typedUsername, setTypedUsername] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const modalRoot = useRef(null);
  const deleteTrigger = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const root = modalRoot.current;
    root?.querySelector("input")?.focus();
    const trapFocus = (event) => {
      if (event.key !== "Tab" || !root) return;
      const controls = [
        ...root.querySelectorAll(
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
      deleteTrigger.current?.focus();
    };
  }, [open]);

  const close = () => {
    if (deleting) return;
    setOpen(false);
    setTypedUsername("");
    setError("");
  };

  const removeUserData = () => {
    try {
      const suffix = `.${user.id}`;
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
    setDeleting(true);
    setError("");
    try {
      await userService.remove(user.id);
      removeUserData();
      // in one step, so that the message reaches the login page (see AuthContext)
      startTransition(() => {
        logout();
        navigate("/login", {
          replace: true,
          state: { message: "Your account was deleted" },
        });
      });
    } catch (failure) {
      const message =
        failure?.status === 401 || failure?.status === 404
          ? "We couldn't delete the account. Please log in again and retry."
          : errorText(failure);
      if (failure?.status === 401) {
        navigate("/login", { replace: true, state: { message } });
      } else {
        setError(message);
      }
    } finally {
      setDeleting(false);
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
