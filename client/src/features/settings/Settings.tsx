import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { exportService } from "../transfer/api";
import { errorText } from "../../shared/errorText";
import { saveBlob } from "../../shared/ui/Shared";
import { DataSection } from "./DataSection";
import { DangerZone } from "./DangerZone";
import { PasswordSection } from "./PasswordSection";
import { PreferencesSection } from "./PreferencesSection";
import { ProfileSection } from "./ProfileSection";
import { SessionSection } from "./SessionSection";
import "./Settings.css";

const SECTION_LINKS = [
  ["Profile", "profile"],
  ["Password", "password"],
  ["Preferences", "preferences"],
  ["Your data", "your-data"],
  ["Session", "session"],
  ["Danger zone", "danger-zone"],
];

export const Settings = () => {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const [toast, setToast] = useState<{
    message: string;
    type: "error" | "success";
  } | null>(null);
  const [backupLoading, setBackupLoading] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(toastTimer.current);
    },
    [],
  );

  const notify = useCallback(
    (message: string, type: "error" | "success" = "error") => {
      clearTimeout(toastTimer.current);
      setToast({ message, type });
      toastTimer.current = setTimeout(() => setToast(null), 4000);
    },
    [],
  );

  const downloadBackup = async () => {
    setBackupLoading(true);
    try {
      saveBlob(await exportService.backup(), "careercrack-backup.json");
    } catch (error) {
      notify(errorText(error));
    } finally {
      setBackupLoading(false);
    }
  };

  const onLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <main className="st-page">
      <header className="st-header">
        <h1>Settings</h1>
        <p>Manage your account and preferences</p>
      </header>
      <div className="st-layout">
        <nav className="st-anchor-nav" aria-label="Settings sections">
          {SECTION_LINKS.map(([label, id]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="st-sections">
          <ProfileSection
            user={user}
            updateUser={updateUser}
            onNotify={notify}
          />
          <PasswordSection onNotify={notify} />
          <PreferencesSection onNotify={notify} />
          <DataSection
            downloadBackup={downloadBackup}
            backupLoading={backupLoading}
          />
          <SessionSection user={user} onLogout={onLogout} />
          <DangerZone
            user={user}
            logout={logout}
            downloadBackup={downloadBackup}
            backupLoading={backupLoading}
            onNotify={notify}
          />
        </div>
      </div>
      {toast ? (
        <div
          className={`st-toast ${toast.type}`}
          role={toast.type === "error" ? "alert" : "status"}
        >
          {toast.message}
        </div>
      ) : null}
    </main>
  );
};
