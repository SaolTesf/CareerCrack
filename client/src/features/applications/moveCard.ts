import type { ApplicationStatus } from "../../shared/constants";
import type { ApplicationSummary, BoardColumn } from "./api";

// the board with one card moved: to the end of the column, or to the given place in it
export const moveCard = (
  board: BoardColumn[],
  card: ApplicationSummary,
  status: string,
  index?: number,
) =>
  board.map((column) => {
    if (column.status !== card.status && column.status !== status)
      return column;
    const applications = column.applications.filter(
      (item) => item.id !== card.id,
    );
    if (column.status === status) {
      const place =
        index === undefined
          ? applications.length
          : Math.max(0, Math.min(index, applications.length));
      applications.splice(place, 0, {
        ...card,
        status: status as ApplicationStatus,
      });
    }
    return { ...column, applications, count: applications.length };
  });
