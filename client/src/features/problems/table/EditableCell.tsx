import { useRef, useState, type ReactNode } from "react";
import type { Choice } from "./options";
import { Options } from "./parts";

// Click a cell to edit it. Enter saves, Escape cancels. Selects save on change.
export const EditableCell = ({
  value,
  onSave,
  options,
  render,
}: {
  value: string | null | undefined;
  onSave: (value: string) => void;
  options?: readonly Choice[];
  render?: (value: string | null | undefined) => ReactNode;
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const cancelled = useRef(false);

  const start = () => {
    cancelled.current = false;
    setDraft(value ?? "");
    setEditing(true);
  };
  const commit = () => {
    setEditing(false);
    const v = draft.trim();
    if (!cancelled.current && v && v !== value) onSave(v);
  };

  if (!editing) {
    return (
      <button
        type="button"
        className="pr-cell"
        onClick={start}
        title="Click to edit"
      >
        {render ? render(value) : value}
      </button>
    );
  }
  if (options) {
    return (
      <select
        className="pr-field"
        autoFocus
        value={draft}
        onChange={(e) => {
          setEditing(false);
          if (e.target.value !== value) onSave(e.target.value);
        }}
        onBlur={() => setEditing(false)}
      >
        <Options options={options} />
      </select>
    );
  }
  return (
    <input
      className="pr-field"
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          cancelled.current = true;
          e.currentTarget.blur();
        }
      }}
    />
  );
};
