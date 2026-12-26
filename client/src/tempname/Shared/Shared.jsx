import React, { useEffect, useRef, useState } from "react";
import { companyService } from "../../services/companyService";

export const FieldError = ({ errors, name }) =>
  errors?.[name] ? (
    <small className="cc-field-error" role="alert">
      {errors[name]}
    </small>
  ) : null;

export const Spinner = ({ label = "Loading…" }) => (
  <div className="cc-spinner" role="status">
    <span />
    {label}
  </div>
);

export const EmptyState = ({ title = "Nothing here yet", children }) => (
  <div className="cc-empty">
    <strong>{title}</strong>
    {children && <div>{children}</div>}
  </div>
);

export const Modal = ({ title, onClose, children, wide = false }) => {
  useEffect(() => {
    const closeOnEscape = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);
  return (
    <div
      className="cc-modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className={`cc-modal ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <h2>{title}</h2>
          <button
            type="button"
            className="cc-icon-button"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </header>
        {children}
      </section>
    </div>
  );
};

export const ConfirmButton = ({
  onConfirm,
  children = "Delete",
  message = "Delete this item?",
  className = "",
}) => {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const timer = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button
      type="button"
      className={`cc-button danger ${armed ? "armed" : ""} ${className}`}
      onClick={() => {
        if (armed) {
          setArmed(false);
          if (window.confirm(message)) onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? "Confirm?" : children}
    </button>
  );
};

export const Pagination = ({
  page,
  onPageChange,
  onSizeChange,
  sizes = [10, 20, 50, 100],
}) => {
  if (!page) return null;
  const number = page.number || 0;
  const totalPages = page.totalPages || 0;
  return (
    <div className="cc-pagination">
      <span>{page.totalElements ?? 0} results</span>
      <label>
        Rows
        <select
          value={page.size || sizes[0]}
          onChange={(e) => onSizeChange?.(Number(e.target.value))}
        >
          {sizes.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        disabled={number <= 0}
        onClick={() => onPageChange(number - 1)}
      >
        Previous
      </button>
      <span>
        Page {totalPages ? number + 1 : 0} of {totalPages}
      </span>
      <button
        type="button"
        disabled={page.last || number + 1 >= totalPages}
        onClick={() => onPageChange(number + 1)}
      >
        Next
      </button>
    </div>
  );
};

export const StatusBadge = ({ status, items, className = "" }) => {
  const match = items?.find((item) => item.value === status);
  return (
    <span
      className={`cc-badge ${className}`}
      style={{ "--badge-color": match?.color || "#8b98a5" }}
    >
      {match?.label || status || "—"}
    </span>
  );
};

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
    onChange?.(
      text ? { companyName: text } : { companyId: null, companyName: "" },
    );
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
                  onChange?.({ companyName: query.trim() });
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

export const saveBlob = ({ blob, filename }, fallback = "download") => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename || fallback;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
