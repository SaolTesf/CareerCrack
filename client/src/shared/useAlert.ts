import { useState } from "react";
import { errorMessage } from "./errorText";

// The alert line of a page. The newest failure stays on screen until it is dismissed, even when a later try
// succeeds, and the page can put messages of its own there.
export const useAlert = (...failures: unknown[]) => {
  const [message, setMessage] = useState("");
  const [seen, setSeen] = useState<unknown[]>([]);
  if (failures.some((failure, i) => (failure ?? null) !== (seen[i] ?? null))) {
    const fresh = failures.find((failure, i) => failure && failure !== seen[i]);
    setSeen(failures);
    if (fresh) setMessage(errorMessage(fresh));
  }
  return [message, setMessage] as const;
};
