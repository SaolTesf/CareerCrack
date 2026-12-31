import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiError } from "../../api/client";
import { errorText } from "../../shared/errorText";
import type { Problem } from "./api";
import { CATEGORIES } from "./categories";
import {
  useCreateProblem,
  useDeleteProblem,
  useProblemPage,
  useRemoveTag,
  useUpdateProblem,
} from "./queries";
import { StatsPanel } from "./StatsPanel";
import { ProblemsTable } from "./table/ProblemsTable";
import type { NewProblem } from "./table/QuickAddRow";
import { isTitle, problemError, TITLE_MESSAGE } from "./validate";
import "./Problems.css";

interface Toast {
  text: string;
  type: "error" | "success";
}

// a message that goes away after a few seconds; a newer one replaces it
const useToast = () => {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const notify = useCallback((text: string, type: Toast["type"] = "error") => {
    clearTimeout(timer.current);
    setToast({ text, type });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);
  return [toast, notify] as const;
};

const Problems = () => {
  const { problems, tags, loading, failure } = useProblemPage();
  const [toast, notify] = useToast();
  const create = useCreateProblem();
  const update = useUpdateProblem();
  const remove = useDeleteProblem();
  const removeTag = useRemoveTag();

  useEffect(() => {
    if (failure) notify(errorText(failure));
  }, [failure, notify]);

  // a change to a problem that is gone needs no message: it just leaves the list
  const reportUnlessGone = (error: ApiError) => {
    if (error.status !== 404) notify(errorText(error));
  };

  const addProblem = async (draft: NewProblem) => {
    const category = CATEGORIES.find((c) => c.name === draft.categoryName);
    if (!category) {
      notify("Category not found");
      return null;
    }
    if (!isTitle(draft.title)) {
      notify(TITLE_MESSAGE);
      return null;
    }
    try {
      return await create.mutateAsync({
        categoryId: category.id,
        title: draft.title,
        difficulty: draft.difficulty,
        status: draft.status,
        tags: [],
      });
    } catch (error) {
      notify(errorText(error));
      return null;
    }
  };

  // answers with the saved problem, or null when it was not saved
  const updateProblem = async (id: number, changes: Partial<Problem>) => {
    const before = problems.find((p) => p.id === id);
    if (!before) return null;
    const next = { ...before, ...changes };
    const refusal = problemError(next);
    if (refusal) {
      notify(refusal);
      return null;
    }
    try {
      return await update.mutateAsync(next);
    } catch (error) {
      reportUnlessGone(error as ApiError);
      return null;
    }
  };

  const deleteProblem = (id: number) => {
    remove
      .mutateAsync(id)
      .then(() => notify("Problem deleted", "success"))
      .catch(reportUnlessGone);
  };

  const deleteProblemTag = (id: number, tag: string) => {
    removeTag.mutateAsync({ id, tag }).catch(reportUnlessGone);
  };

  return (
    <div className="pr-page">
      <header className="pr-header">
        <h1>My problems</h1>
        <p>
          Track what you have solved, what needs review, and what is still to
          do.
        </p>
      </header>

      <StatsPanel problems={problems} />

      <ProblemsTable
        problems={problems}
        loading={loading}
        onAdd={addProblem}
        onUpdate={updateProblem}
        onDelete={deleteProblem}
        onDeleteProblemTag={deleteProblemTag}
      />

      <datalist id="pr-tag-options">
        {tags.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      {toast && (
        <div className={`pr-toast ${toast.type}`} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
};

export default Problems;
