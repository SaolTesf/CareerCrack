import { useState, type ChangeEvent } from "react";
import { FaPlus } from "react-icons/fa";
import { isTitle } from "../validate";
import {
  CATEGORY_OPTIONS,
  DIFFICULTY_OPTIONS,
  STATUS_OPTIONS,
} from "./options";
import { Options } from "./parts";

export interface NewProblem {
  title: string;
  categoryName: string;
  difficulty: string;
  status: string;
}

// First row of the table: type a title and press Enter to add a problem.
export const QuickAddRow = ({
  onAdd,
  onCreated,
}: {
  onAdd: (draft: NewProblem) => Promise<{ id: number } | null>;
  onCreated: (id: number) => void;
}) => {
  const [draft, setDraft] = useState<NewProblem>({
    title: "",
    categoryName: "LEETCODE",
    difficulty: "easy",
    status: "TODO",
  });
  const [saving, setSaving] = useState(false);
  const set =
    (k: keyof NewProblem) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setDraft((d) => ({ ...d, [k]: e.target.value }));

  const submit = async () => {
    const title = draft.title.trim();
    if (!isTitle(title) || saving) return;
    setSaving(true);
    const created = await onAdd({ ...draft, title });
    setSaving(false);
    if (created) {
      setDraft((d) => ({ ...d, title: "" }));
      onCreated(created.id);
    }
  };

  return (
    <tr className="pr-add-row">
      <td>
        <FaPlus aria-hidden="true" />
      </td>
      <td>
        <input
          className="pr-field"
          placeholder="New problem title, press Enter"
          aria-label="New problem title"
          value={draft.title}
          onChange={set("title")}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
      </td>
      <td>
        <select
          className="pr-field"
          aria-label="Category"
          value={draft.categoryName}
          onChange={set("categoryName")}
        >
          <Options options={CATEGORY_OPTIONS} />
        </select>
      </td>
      <td>
        <select
          className="pr-field"
          aria-label="Difficulty"
          value={draft.difficulty}
          onChange={set("difficulty")}
        >
          <Options options={DIFFICULTY_OPTIONS} />
        </select>
      </td>
      <td>
        <select
          className="pr-field"
          aria-label="Status"
          value={draft.status}
          onChange={set("status")}
        >
          <Options options={STATUS_OPTIONS} />
        </select>
      </td>
      <td className="pr-muted">Add tags after creating</td>
      <td>
        <button
          type="button"
          className="pr-btn primary"
          onClick={submit}
          disabled={saving || !draft.title.trim()}
        >
          Add
        </button>
      </td>
    </tr>
  );
};
