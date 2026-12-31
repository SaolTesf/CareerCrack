import React, { useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import type { Problem } from "../api";
import { columns, type ProblemActions } from "./columns";
import { DetailPanel } from "./DetailPanel";
import { NO_FILTERS, ProblemFilters, type Filters } from "./ProblemFilters";
import { ProblemPager } from "./ProblemPager";
import { QuickAddRow, type NewProblem } from "./QuickAddRow";

export const ProblemsTable = ({
  problems,
  loading,
  onAdd,
  onUpdate,
  onDelete,
  onDeleteProblemTag,
}: {
  problems: Problem[];
  loading: boolean;
  onAdd: (draft: NewProblem) => Promise<Problem | null>;
  onUpdate: (id: number, changes: Partial<Problem>) => Promise<Problem | null>;
  onDelete: (id: number) => void;
  onDeleteProblemTag: (id: number, tag: string) => void;
}) => {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const firstPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));

  const data = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return problems.filter(
      (p) =>
        (!filters.status || p.status === filters.status) &&
        (!filters.categoryName || p.categoryName === filters.categoryName) &&
        (!filters.difficulty || p.difficulty === filters.difficulty) &&
        (!q ||
          [p.title, p.categoryName, ...(p.tags ?? [])].some((s) =>
            s?.toLowerCase().includes(q),
          )),
    );
  }, [problems, filters]);

  const meta: ProblemActions = {
    expandedId,
    toggle: (id) => setExpandedId((cur) => (cur === id ? null : id)),
    update: onUpdate,
    remove: onDelete,
  };
  const table = useReactTable({
    data,
    columns,
    getRowId: (p) => String(p.id),
    state: { sorting, pagination },
    onSortingChange: (updater) => {
      setSorting(updater);
      firstPage();
    },
    onPaginationChange: setPagination,
    autoResetPageIndex: false, // editing a row must not bounce you back to page 1
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    meta,
  });

  // step back if the last page empties out
  const pageCount = table.getPageCount();
  if (pageCount > 0 && pagination.pageIndex >= pageCount)
    setPagination((p) => ({ ...p, pageIndex: pageCount - 1 }));

  const hasFilters = Object.values(filters).some(Boolean);
  const rows = table.getRowModel().rows;

  return (
    <div>
      <ProblemFilters
        filters={filters}
        onChange={(next) => {
          setFilters(next);
          firstPage();
        }}
      />

      <div className="pr-table-wrap">
        <table className="pr-table">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const dir = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      className={canSort ? "sortable" : ""}
                      onClick={header.column.getToggleSortingHandler()}
                      aria-sort={
                        dir === "asc"
                          ? "ascending"
                          : dir === "desc"
                            ? "descending"
                            : undefined
                      }
                    >
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                      {dir === "asc" ? " ▲" : dir === "desc" ? " ▼" : ""}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            <QuickAddRow onAdd={onAdd} onCreated={setExpandedId} />
            {rows.map((row) => {
              const open = expandedId === row.original.id;
              return (
                <React.Fragment key={row.id}>
                  <tr className={open ? "pr-row open" : "pr-row"}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </td>
                    ))}
                  </tr>
                  {open && (
                    <tr className="pr-detail-row">
                      <td colSpan={columns.length}>
                        <DetailPanel
                          problem={row.original}
                          onSave={(changes) =>
                            onUpdate(row.original.id, changes)
                          }
                          onDeleteProblemTag={(tag) =>
                            onDeleteProblemTag(row.original.id, tag)
                          }
                        />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="pr-empty">
                  {loading
                    ? "Loading your problems..."
                    : hasFilters
                      ? "No problems match these filters. Clear them to see everything."
                      : "No problems yet. Type a title in the first row and press Enter to add one."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ProblemPager table={table} total={data.length} />
    </div>
  );
};
