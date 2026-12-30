import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { Download, FieldErrors, Page } from "../../api/client";

export const FieldError = ({
  errors,
  name,
}: {
  errors?: FieldErrors | null;
  name: string;
}) =>
  errors?.[name] ? (
    <small className="cc-field-error" role="alert">
      {errors[name]}
    </small>
  ) : null;

export const Spinner = ({ label = "Loading…" }: { label?: string }) => (
  <div className="cc-spinner" role="status">
    <span />
    {label}
  </div>
);

export const EmptyState = ({
  title = "Nothing here yet",
  children,
}: {
  title?: string;
  children?: ReactNode;
}) => (
  <div className="cc-empty">
    <strong>{title}</strong>
    {children && <div>{children}</div>}
  </div>
);

export const Modal = ({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) => {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) =>
      event.key === "Escape" && onClose();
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
}: {
  onConfirm: () => void;
  children?: ReactNode;
  message?: string;
  className?: string;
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
}: {
  page?: Partial<Page<unknown>> | null;
  onPageChange: (page: number) => void;
  onSizeChange?: (size: number) => void;
  sizes?: number[];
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

export const StatusBadge = ({
  status,
  items,
  className = "",
}: {
  status?: string | null;
  // a badge without a color of its own is grey
  items?: readonly { value: string; label: string; color?: string }[];
  className?: string;
}) => {
  const match = items?.find((item) => item.value === status);
  return (
    <span
      className={`cc-badge ${className}`}
      style={{ "--badge-color": match?.color || "#8b98a5" } as CSSProperties}
    >
      {match?.label || status || "—"}
    </span>
  );
};

export const saveBlob = (
  { blob, filename }: Download,
  fallback = "download",
) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename || fallback;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
