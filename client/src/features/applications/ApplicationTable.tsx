import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { APPLICATION_STATUSES } from "../../shared/constants";
import {
  formatDate,
  formatInstant,
  formatSalaryRange,
} from "../../shared/formatters";
import { EmptyState, StatusBadge } from "../../shared/ui/Shared";
import type { ApplicationSummary } from "./api";

// the server's name for what each column sorts by
const SORTABLE: Record<string, string> = {
  companyName: "company.name",
  roleTitle: "roleTitle",
  status: "status",
  salary: "salaryMin",
  location: "location",
  appliedDate: "appliedDate",
  source: "source",
  updatedAt: "updatedAt",
};

const columns: ColumnDef<ApplicationSummary>[] = [
  { accessorKey: "companyName", header: "Company" },
  { accessorKey: "roleTitle", header: "Role" },
  { accessorKey: "status", header: "Stage" },
  { id: "salary", header: "Salary" },
  { accessorKey: "location", header: "Location / mode" },
  { accessorKey: "appliedDate", header: "Applied" },
  { accessorKey: "source", header: "Source" },
  { accessorKey: "updatedAt", header: "Updated" },
];

export const ApplicationTable = ({
  rows,
  sortBy,
  ascending,
  onSort,
  onOpen,
  onAdd,
}: {
  rows: ApplicationSummary[];
  sortBy: string;
  ascending: boolean;
  onSort: (field: string) => void;
  onOpen: (id: number) => void;
  onAdd: () => void;
}) => {
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });
  return (
    <div className="tr-table-wrap">
      <table className="tr-table ap-table">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th
                  key={header.id}
                  onClick={() => {
                    const field = SORTABLE[header.id];
                    if (field) onSort(field);
                  }}
                >
                  {flexRender(
                    header.column.columnDef.header,
                    header.getContext(),
                  )}
                  {sortBy === SORTABLE[header.id]
                    ? ascending
                      ? " ▲"
                      : " ▼"
                    : ""}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => {
            const a = row.original;
            return (
              <tr
                key={row.id}
                className="tr-click-row"
                onClick={() => onOpen(a.id)}
              >
                <td>{a.companyName || "—"}</td>
                <td>
                  <strong>{a.roleTitle}</strong>
                </td>
                <td>
                  <StatusBadge status={a.status} items={APPLICATION_STATUSES} />
                </td>
                <td>
                  {formatSalaryRange(
                    a.salaryMin,
                    a.salaryMax,
                    a.salaryCurrency,
                    a.salaryPeriod,
                  )}
                </td>
                <td>
                  {[a.location, a.workMode?.toLowerCase()]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </td>
                <td>{formatDate(a.appliedDate)}</td>
                <td>{a.source || "—"}</td>
                <td>{formatInstant(a.updatedAt)}</td>
              </tr>
            );
          })}
          {!rows.length && (
            <tr>
              <td colSpan={8}>
                <EmptyState title="No applications found">
                  <button className="cc-button primary" onClick={onAdd}>
                    Add an application
                  </button>
                </EmptyState>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};
