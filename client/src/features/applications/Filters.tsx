import { APPLICATION_STATUSES } from "../../shared/constants";
import { CompanyPicker } from "../companies/CompanyPicker";

export interface TableFilters {
  status: string;
  companyId: number | string;
  // what the company box holds; only the id is sent
  companyName?: string;
  appliedFrom: string;
  appliedTo: string;
}

export const Filters = ({
  filters,
  search,
  valid,
  onSearch,
  onChange,
}: {
  filters: TableFilters;
  search: string;
  valid: boolean;
  onSearch: (text: string) => void;
  onChange: (change: Partial<TableFilters>) => void;
}) => (
  <>
    <div className="tr-toolbar ap-filters">
      <input
        className="cc-input"
        placeholder="Search role, company or location"
        maxLength={100}
        value={search}
        onChange={(e) => onSearch(e.target.value)}
      />
      <select
        className="cc-select"
        value={filters.status}
        onChange={(e) => onChange({ status: e.target.value })}
      >
        <option value="">All stages</option>
        {APPLICATION_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <div className="ap-company-filter">
        <CompanyPicker
          value={{
            companyId: filters.companyId,
            companyName: filters.companyName,
          }}
          onChange={(v) =>
            onChange({
              companyId: v.companyId || "",
              companyName: v.companyName || "",
            })
          }
        />
      </div>
      <label className="ap-date-filter">
        Applied from
        <input
          className="cc-input"
          type="date"
          value={filters.appliedFrom}
          onChange={(e) => onChange({ appliedFrom: e.target.value })}
        />
      </label>
      <label className="ap-date-filter">
        To
        <input
          className="cc-input"
          type="date"
          value={filters.appliedTo}
          onChange={(e) => onChange({ appliedTo: e.target.value })}
        />
      </label>
    </div>
    {!valid && (
      <small className="cc-field-error">
        Applied-from date must not be after applied-to date.
      </small>
    )}
  </>
);
