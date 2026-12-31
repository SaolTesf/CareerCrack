import { FaSearch } from "react-icons/fa";
import {
  CATEGORY_OPTIONS,
  DIFFICULTY_OPTIONS,
  STATUS_OPTIONS,
} from "./options";
import { Options } from "./parts";

export interface Filters {
  q: string;
  status: string;
  categoryName: string;
  difficulty: string;
}

export const NO_FILTERS: Filters = {
  q: "",
  status: "",
  categoryName: "",
  difficulty: "",
};

export const ProblemFilters = ({
  filters,
  onChange,
}: {
  filters: Filters;
  onChange: (filters: Filters) => void;
}) => {
  const set = (k: keyof Filters) => (e: { target: { value: string } }) =>
    onChange({ ...filters, [k]: e.target.value });
  return (
    <div className="pr-toolbar">
      <div className="pr-search">
        <FaSearch aria-hidden="true" />
        <input
          className="pr-field"
          placeholder="Search by title, category or tag"
          aria-label="Search problems"
          value={filters.q}
          onChange={set("q")}
        />
      </div>
      <select
        className="pr-field"
        aria-label="Filter by status"
        value={filters.status}
        onChange={set("status")}
      >
        <option value="">All statuses</option>
        <Options options={STATUS_OPTIONS} />
      </select>
      <select
        className="pr-field"
        aria-label="Filter by category"
        value={filters.categoryName}
        onChange={set("categoryName")}
      >
        <option value="">All categories</option>
        <Options options={CATEGORY_OPTIONS} />
      </select>
      <select
        className="pr-field"
        aria-label="Filter by difficulty"
        value={filters.difficulty}
        onChange={set("difficulty")}
      >
        <option value="">All difficulties</option>
        <Options options={DIFFICULTY_OPTIONS} />
      </select>
      {Object.values(filters).some(Boolean) && (
        <button
          type="button"
          className="pr-btn"
          onClick={() => onChange(NO_FILTERS)}
        >
          Clear filters
        </button>
      )}
    </div>
  );
};
