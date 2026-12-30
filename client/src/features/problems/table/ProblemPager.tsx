import type { Table } from "@tanstack/react-table";
import type { Problem } from "../api";

export const ProblemPager = ({
  table,
  total,
}: {
  table: Table<Problem>;
  total: number;
}) => {
  const { pageIndex, pageSize } = table.getState().pagination;
  const pageCount = table.getPageCount();
  return (
    <div className="pr-footer">
      <span>
        Showing {total ? pageIndex * pageSize + 1 : 0} to{" "}
        {Math.min((pageIndex + 1) * pageSize, total)} of {total}
      </span>
      <div className="pr-pager">
        <select
          className="pr-field"
          aria-label="Rows per page"
          value={pageSize}
          onChange={(e) => table.setPageSize(Number(e.target.value))}
        >
          {[10, 25, 50].map((n) => (
            <option key={n} value={n}>
              {n} per page
            </option>
          ))}
        </select>
        <button
          type="button"
          className="pr-btn"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          Previous
        </button>
        <span>
          Page {pageCount ? pageIndex + 1 : 0} of {pageCount}
        </span>
        <button
          type="button"
          className="pr-btn"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
        >
          Next
        </button>
      </div>
    </div>
  );
};
