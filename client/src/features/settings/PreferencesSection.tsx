import { useEffect, useRef, useState } from "react";
import { usePreferences, type Preferences } from "./usePreferences";

export const PreferencesSection = ({
  onNotify,
}: {
  onNotify: (message: string) => void;
}) => {
  const [preferences, setPreference] = usePreferences();
  const [saved, setSaved] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (name: keyof Preferences, value: string | number) => {
    if (!setPreference(name, value)) {
      onNotify("Could not save this preference on this device.");
      return;
    }
    clearTimeout(timer.current);
    setSaved("Saved");
    timer.current = setTimeout(() => setSaved(""), 2000);
  };

  return (
    <section
      className="st-card"
      id="preferences"
      aria-labelledby="st-preferences-title"
    >
      <h2 id="st-preferences-title">Preferences</h2>
      <div className="st-form">
        <label htmlFor="st-default-view">
          Default applications view
          <select
            id="st-default-view"
            value={preferences.defaultApplicationsView}
            onChange={(event) =>
              change("defaultApplicationsView", event.target.value)
            }
          >
            <option value="board">Board</option>
            <option value="table">Table</option>
          </select>
        </label>
        <label htmlFor="st-rows-per-page">
          Rows per page
          <select
            id="st-rows-per-page"
            value={preferences.rowsPerPage}
            onChange={(event) =>
              change("rowsPerPage", Number(event.target.value))
            }
          >
            {[10, 20, 50, 100].map((rows) => (
              <option key={rows} value={rows}>
                {rows}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="st-note">Stored on this device only.</p>
      {saved ? (
        <p className="st-saved" role="status">
          {saved}
        </p>
      ) : null}
    </section>
  );
};
