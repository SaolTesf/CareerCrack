import type { User } from "../auth/api";

export const SessionSection = ({
  user,
  onLogout,
}: {
  user: User | null;
  onLogout: () => void;
}) => (
  <section className="st-card" id="session" aria-labelledby="st-session-title">
    <h2 id="st-session-title">Session</h2>
    <p>
      Signed in as <strong>{user?.email || "—"}</strong>
    </p>
    <p>
      Username: <strong>{user?.username || "—"}</strong>
    </p>
    <button type="button" className="st-button" onClick={onLogout}>
      Log out
    </button>
    <p className="st-note">Logging out signs you out on all your devices.</p>
  </section>
);
