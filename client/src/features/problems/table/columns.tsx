import type { ColumnDef, SortingFn } from "@tanstack/react-table";
import {
  FaChevronDown,
  FaChevronRight,
  FaExternalLinkAlt,
} from "react-icons/fa";
import { isWebLink } from "../../../shared/links";
import type { Problem } from "../api";
import { DeleteButton } from "./DeleteButton";
import { EditableCell } from "./EditableCell";
import {
  CATEGORY_OPTIONS,
  DIFFICULTY_OPTIONS,
  labelOf,
  STATUS_OPTIONS,
  type Choice,
} from "./options";
import { Badge } from "./parts";

// what the cells can do, handed to them by the table
export interface ProblemActions {
  expandedId: number | null;
  toggle: (id: number) => void;
  update: (id: number, changes: Partial<Problem>) => void;
  remove: (id: number) => void;
}

// sorts in the order the choices are listed, not by their spelling
const rankSort =
  (options: readonly Choice[]): SortingFn<Problem> =>
  (a, b, id) =>
    options.findIndex((o) => o.value === a.getValue(id)) -
    options.findIndex((o) => o.value === b.getValue(id));

export const columns: ColumnDef<Problem>[] = [
  {
    id: "expand",
    header: "",
    cell: ({ row, table }) => {
      const { expandedId, toggle } = table.options.meta as ProblemActions;
      const isOpen = expandedId === row.original.id;
      return (
        <button
          type="button"
          className="pr-icon"
          aria-expanded={isOpen}
          aria-label={isOpen ? "Hide details" : "Show details"}
          onClick={() => toggle(row.original.id)}
        >
          {isOpen ? <FaChevronDown /> : <FaChevronRight />}
        </button>
      );
    },
  },
  {
    accessorKey: "title",
    header: "Title",
    cell: ({ row, table }) => {
      const { update } = table.options.meta as ProblemActions;
      return (
        <div className="pr-title">
          <EditableCell
            value={row.original.title}
            onSave={(title) => update(row.original.id, { title })}
          />
          {isWebLink(row.original.externalLink) && (
            <a
              className="pr-link"
              href={row.original.externalLink!}
              target="_blank"
              rel="noreferrer"
              aria-label="Open problem link"
            >
              <FaExternalLinkAlt />
            </a>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "categoryName",
    header: "Category",
    cell: ({ row, table }) => {
      const { update } = table.options.meta as ProblemActions;
      return (
        <EditableCell
          value={row.original.categoryName}
          options={CATEGORY_OPTIONS}
          render={(v) => labelOf(CATEGORY_OPTIONS, v)}
          onSave={(categoryName) => update(row.original.id, { categoryName })}
        />
      );
    },
  },
  {
    accessorKey: "difficulty",
    header: "Difficulty",
    sortingFn: rankSort(DIFFICULTY_OPTIONS),
    cell: ({ row, table }) => {
      const { update } = table.options.meta as ProblemActions;
      return (
        <EditableCell
          value={row.original.difficulty}
          options={DIFFICULTY_OPTIONS}
          render={(v) => (
            <Badge prefix="d" value={v} options={DIFFICULTY_OPTIONS} />
          )}
          onSave={(difficulty) => update(row.original.id, { difficulty })}
        />
      );
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    sortingFn: rankSort(STATUS_OPTIONS),
    cell: ({ row, table }) => {
      const { update } = table.options.meta as ProblemActions;
      return (
        <EditableCell
          value={row.original.status}
          options={STATUS_OPTIONS}
          render={(v) => (
            <Badge prefix="s" value={v} options={STATUS_OPTIONS} />
          )}
          onSave={(status) => update(row.original.id, { status })}
        />
      );
    },
  },
  {
    id: "tags",
    header: "Tags",
    accessorFn: (p) => p.tags ?? [],
    enableSorting: false,
    cell: ({ row, table }) => {
      const { toggle } = table.options.meta as ProblemActions;
      const tags = row.original.tags ?? [];
      return (
        <button
          type="button"
          className="pr-tags-btn"
          title="Click to view and edit tags"
          onClick={() => toggle(row.original.id)}
        >
          {tags.slice(0, 2).map((t) => (
            <span key={t} className="pr-tag">
              {t}
            </span>
          ))}
          {tags.length > 2 && (
            <span className="pr-tag more">+{tags.length - 2}</span>
          )}
          {tags.length === 0 && <span className="pr-muted">Add tags</span>}
        </button>
      );
    },
  },
  {
    id: "actions",
    header: "",
    cell: ({ row, table }) => {
      const { remove } = table.options.meta as ProblemActions;
      return <DeleteButton onConfirm={() => remove(row.original.id)} />;
    },
  },
];
