import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";

const DEFAULT_PREFERENCES = {
  defaultApplicationsView: "board",
  rowsPerPage: 20,
};
const VIEW_OPTIONS = ["board", "table"];
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const PREFERENCES_EVENT = "careercrack:preferences-changed";

const storageFor = () => {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
};

export const preferenceKey = (userId) => `careercrack.prefs.${userId}`;

export const normalizePreferences = (value = {}) => ({
  defaultApplicationsView: VIEW_OPTIONS.includes(value.defaultApplicationsView)
    ? value.defaultApplicationsView
    : DEFAULT_PREFERENCES.defaultApplicationsView,
  rowsPerPage: PAGE_SIZE_OPTIONS.includes(Number(value.rowsPerPage))
    ? Number(value.rowsPerPage)
    : DEFAULT_PREFERENCES.rowsPerPage,
});

export const readPreferences = (userId, storage = storageFor()) => {
  if (!userId || !storage) return { ...DEFAULT_PREFERENCES };
  try {
    const stored = storage.getItem(preferenceKey(userId));
    return stored
      ? normalizePreferences(JSON.parse(stored))
      : { ...DEFAULT_PREFERENCES };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
};

export const writePreferences = (
  userId,
  preferences,
  storage = storageFor(),
) => {
  if (!userId || !storage) return false;
  try {
    storage.setItem(
      preferenceKey(userId),
      JSON.stringify(normalizePreferences(preferences)),
    );
    return true;
  } catch {
    return false;
  }
};

export const usePreferences = () => {
  const { user } = useAuth();
  const userId = user?.id;
  const [prefs, setPrefs] = useState(() => readPreferences(userId));
  const prefsRef = useRef(prefs);

  useEffect(() => {
    const next = readPreferences(userId);
    prefsRef.current = next;
    setPrefs(next);
  }, [userId]);

  useEffect(() => {
    const refresh = (event) => {
      if (event.type === "storage" && event.key !== preferenceKey(userId))
        return;
      if (
        event.type === PREFERENCES_EVENT &&
        event.detail?.key !== preferenceKey(userId)
      )
        return;
      const next = readPreferences(userId);
      prefsRef.current = next;
      setPrefs(next);
    };
    window.addEventListener("storage", refresh);
    window.addEventListener(PREFERENCES_EVENT, refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(PREFERENCES_EVENT, refresh);
    };
  }, [userId]);

  const setPref = useCallback(
    (name, value) => {
      if (!userId || !Object.hasOwn(DEFAULT_PREFERENCES, name)) return false;
      const next = normalizePreferences({ ...prefsRef.current, [name]: value });
      if (next[name] !== value) return false;
      if (!writePreferences(userId, next)) return false;
      prefsRef.current = next;
      setPrefs(next);
      try {
        window.dispatchEvent(
          new CustomEvent(PREFERENCES_EVENT, {
            detail: { key: preferenceKey(userId) },
          }),
        );
      } catch {
        return true;
      }
      return true;
    },
    [userId],
  );

  return [prefs, setPref];
};
