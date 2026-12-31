import { useState } from "react";

export interface ListParams {
  page: number;
  size: number;
  sortBy: string;
  ascending: boolean;
}

// which page of a sorted list is on screen
export const useListParams = (initial: ListParams) => {
  const [params, setParams] = useState(initial);
  return {
    params,
    // choosing the column that already sorts turns the order around
    sort: (key: string) =>
      setParams((p) => ({
        ...p,
        page: 0,
        sortBy: key,
        ascending: p.sortBy === key ? !p.ascending : true,
      })),
    goToPage: (page: number) => setParams((p) => ({ ...p, page })),
    resize: (size: number) => setParams((p) => ({ ...p, page: 0, size })),
  };
};
