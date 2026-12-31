import { useEffect, useState } from "react";

// the value once it has stopped changing for that many milliseconds; its first value comes at once
export const useDebouncedValue = <T>(value: T, delay: number) => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
};
