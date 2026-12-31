import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useAuth } from "../auth/AuthContext";

export interface Preferences {
  defaultApplicationsView: string;
  rowsPerPage: number;
}

const DEFAULT_PREFERENCES: Preferences = {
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

export const preferenceKey = (userId: number | string | undefined) =>
  `careercrack.prefs.${userId}`;

export const normalizePreferences = (
  value: Partial<Record<keyof Preferences, unknown>> = {},
): Preferences => ({
  defaultApplicationsView: VIEW_OPTIONS.includes(
    value.defaultApplicationsView as string,
  )
    ? (value.defaultApplicationsView as string)
    : DEFAULT_PREFERENCES.defaultApplicationsView,
  rowsPerPage: PAGE_SIZE_OPTIONS.includes(Number(value.rowsPerPage))
    ? Number(value.rowsPerPage)
    : DEFAULT_PREFERENCES.rowsPerPage,
});

export const readPreferences = (
  userId: number | string | undefined,
  storage: Pick<Storage, "getItem"> | null = storageFor(),
): Preferences => {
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
  userId: number | string | undefined,
  preferences: Partial<Record<keyof Preferences, unknown>>,
  storage: Pick<Storage, "setItem"> | null = storageFor(),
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

  // told of changes made in this tab and in the others
  const subscribe = useCallback(
    (changed: () => void) => {
      const refresh = (event: Event) => {
        const key =
          event.type === "storage"
            ? (event as StorageEvent).key
            : (event as CustomEvent<{ key: string }>).detail?.key;
        if (key === preferenceKey(userId)) changed();
      };
      window.addEventListener("storage", refresh);
      window.addEventListener(PREFERENCES_EVENT, refresh);
      return () => {
        window.removeEventListener("storage", refresh);
        window.removeEventListener(PREFERENCES_EVENT, refresh);
      };
    },
    [userId],
  );
  // as text, so that React can tell whether anything changed
  const stored = useSyncExternalStore(subscribe, () =>
    JSON.stringify(readPreferences(userId)),
  );
  const prefs = useMemo(() => JSON.parse(stored) as Preferences, [stored]);

  const setPref = useCallback(
    (name: keyof Preferences, value: unknown) => {
      if (!userId || !Object.hasOwn(DEFAULT_PREFERENCES, name)) return false;
      const next = normalizePreferences({
        ...readPreferences(userId),
        [name]: value,
      });
      if (next[name] !== value) return false;
      if (!writePreferences(userId, next)) return false;
      window.dispatchEvent(
        new CustomEvent(PREFERENCES_EVENT, {
          detail: { key: preferenceKey(userId) },
        }),
      );
      return true;
    },
    [userId],
  );

  return [prefs, setPref] as const;
};
