import { useEffect } from "react";
import { errorMessage } from "../../../shared/errorText";

// a section's failed loads show in the page's own alert line
export const useReported = (
  failure: unknown,
  report: (message: string) => void,
) => {
  useEffect(() => {
    if (failure) report(errorMessage(failure));
  }, [failure, report]);
};
