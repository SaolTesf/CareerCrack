import { useState } from "react";

// what a list goes on showing while its next page is on its way, or could not be had
export const useLastData = <T>(data: T | undefined) => {
  const [last, setLast] = useState(data);
  if (data !== undefined && data !== last) setLast(data);
  return data !== undefined ? data : last;
};
