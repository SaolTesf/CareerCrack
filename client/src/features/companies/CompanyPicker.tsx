import { useState } from "react";
import { useDebouncedValue } from "../../shared/useDebouncedValue";
import { useLastData } from "../../shared/useLastData";
import type { Company } from "./api";
import { useCompanySearch } from "./queries";

export const CompanyPicker = ({
  value = {},
  onChange,
  error,
  id = "company-picker",
}: {
  value?: {
    companyId?: number | string | null;
    companyName?: string | null;
  };
  onChange?: (picked: {
    companyId: number | null;
    companyName: string;
  }) => void;
  error?: string;
  id?: string;
}) => {
  const [query, setQuery] = useState(value.companyName || "");
  const [open, setOpen] = useState(false);

  // when what the form holds changes, the box shows it
  const [held, setHeld] = useState(value);
  if (
    held.companyId !== value.companyId ||
    held.companyName !== value.companyName
  ) {
    setHeld(value);
    setQuery(value.companyName || "");
  }

  const text = useDebouncedValue(query.trim(), 250);
  const search = useCompanySearch(text, !!text || open);
  // the last answer stays up while the next search is on its way
  const results = useLastData(search.data) ?? [];

  const type = (text: string) => {
    setQuery(text);
    setOpen(true);
    onChange?.({ companyId: null, companyName: text });
  };
  const pick = (company: Company) => {
    setQuery(company.name);
    setOpen(false);
    onChange?.({ companyId: company.id, companyName: company.name });
  };

  return (
    <div className="cc-picker">
      <input
        id={id}
        className="cc-input"
        autoComplete="off"
        value={query}
        aria-invalid={!!error}
        onChange={(e) => type(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        placeholder="Search or type a company"
      />
      {open && (query.trim() || results.length > 0) && (
        <div className="cc-picker-menu">
          {results.map((company) => (
            <button
              type="button"
              key={company.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(company)}
            >
              {company.name}
              {company.industry ? <small>{company.industry}</small> : null}
            </button>
          ))}
          {query.trim() &&
            !results.some(
              (company) =>
                company.name.toLowerCase() === query.trim().toLowerCase(),
            ) && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange?.({ companyId: null, companyName: query.trim() });
                  setOpen(false);
                }}
              >
                Create “{query.trim()}”
              </button>
            )}
        </div>
      )}
      {error && <small className="cc-field-error">{error}</small>}
    </div>
  );
};
