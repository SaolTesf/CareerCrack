import { useEffect, useRef, useState } from "react";
import { companyService } from "./companyService";

export const CompanyPicker = ({
  value = {},
  onChange,
  error,
  id = "company-picker",
}) => {
  const [query, setQuery] = useState(value.companyName || "");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const requestId = useRef(0);
  const selectedName = value.companyId ? value.companyName || "" : "";

  useEffect(() => {
    setQuery(selectedName || value.companyName || "");
  }, [value.companyId, value.companyName]);

  useEffect(() => {
    const text = query.trim();
    if (!text && !open) return undefined;
    const thisRequest = ++requestId.current;
    const timer = setTimeout(() => {
      companyService
        .search(text)
        .then((items) => {
          if (requestId.current === thisRequest)
            setResults(Array.isArray(items) ? items : []);
        })
        .catch(() => {
          if (requestId.current === thisRequest) setResults([]);
        });
    }, 250);
    return () => clearTimeout(timer);
  }, [query, open]);

  const type = (text) => {
    setQuery(text);
    setOpen(true);
    onChange?.({ companyId: null, companyName: text });
  };
  const pick = (company) => {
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
