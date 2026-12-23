import React, { useCallback, useEffect, useRef, useState } from "react";
import { problemService } from "../../services/problemService";
import { tagService } from "../../services/tagService";
import { CATEGORIES } from "../../services/problemCategoryService";
import { StatsPanel } from "./StatsPanel";
import { ProblemsTable } from "./ProblemsTable";
import { errorText } from "../../shared/errorText";
import "./Problems.css";

// PUT replaces the whole record, so always send every field.
const toUpdateBody = (p) => ({
  category: p.categoryName,
  title: p.title,
  externalLink: p.externalLink,
  difficulty: p.difficulty,
  status: p.status,
  description: p.description,
  solution: p.solution,
  code: p.code,
  codeLanguage: p.codeLanguage,
  ...(Array.isArray(p.tags) ? { tags: p.tags } : {}),
});

const Problems = () => {
  const [problems, setProblems] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const timer = useRef();

  const notify = useCallback((text, type = "error") => {
    clearTimeout(timer.current);
    setToast({ text, type });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    Promise.all([problemService.getAllMine(), tagService.getAll()])
      .then(([rows, tags]) => {
        setProblems(rows);
        setAllTags(tags.map((t) => t.name));
      })
      .catch((e) => notify(errorText(e)))
      .finally(() => setLoading(false));
  }, [notify]);

  const addProblem = async (draft) => {
    const category = CATEGORIES.find((c) => c.name === draft.categoryName);
    if (!category || ![1, 2, 3].includes(category.id)) {
      notify("Category not found");
      return null;
    }
    if (draft.title.trim().length < 5 || draft.title.trim().length > 255) {
      notify("Title must be between 5 and 255 characters");
      return null;
    }
    try {
      const created = await problemService.create({
        categoryId: category.id,
        title: draft.title,
        difficulty: draft.difficulty,
        status: draft.status,
        tags: [],
      });
      setProblems((prev) => [created, ...prev]);
      return created;
    } catch (e) {
      notify(errorText(e));
      return null;
    }
  };

  // Optimistic: update the UI first, roll back if the server rejects it.
  const updateProblem = async (id, changes) => {
    const before = problems.find((p) => p.id === id);
    if (!before) return null;
    const next = { ...before, ...changes };
    if (
      typeof next.title === "string" &&
      (next.title.trim().length < 5 || next.title.trim().length > 255)
    ) {
      notify("Title must be between 5 and 255 characters");
      return null;
    }
    if (
      next.externalLink &&
      !/^https?:\/\/\S+$/i.test(next.externalLink.trim())
    ) {
      notify("Link must start with http:// or https://");
      return null;
    }
    if ((next.externalLink || "").length > 2048) {
      notify("Link must be at most 2048 characters");
      return null;
    }
    if ((next.difficulty || "").length > 10) {
      notify("Difficulty must be at most 10 characters");
      return null;
    }
    const knownStatuses = ["TODO", "ATTEMPTED", "REVIEW", "SOLVED", "MASTERED"];
    if (
      next.status &&
      (next.status.length < 4 ||
        next.status.length > 20 ||
        !knownStatuses.includes(next.status))
    ) {
      notify(
        `Unknown status '${next.status}'. Use one of: ${knownStatuses.join(", ")}`,
      );
      return null;
    }
    if (
      (next.description || "").length > 20000 ||
      (next.solution || "").length > 20000 ||
      (next.code || "").length > 20000
    ) {
      notify("Description, notes and code must be at most 20000 characters");
      return null;
    }
    if (
      (next.tags ?? []).length > 20 ||
      (next.tags ?? []).some((tag) => tag.length > 50)
    ) {
      notify("A problem can have at most 20 tags, each at most 50 characters");
      return null;
    }
    if (!CATEGORIES.some((category) => category.name === next.categoryName)) {
      notify("Category not found");
      return null;
    }
    setProblems((prev) => prev.map((p) => (p.id === id ? next : p)));
    try {
      const saved = await problemService.update(id, toUpdateBody(next));
      setProblems((prev) => prev.map((p) => (p.id === id ? saved : p)));
      try {
        const tags = await tagService.getAll();
        setAllTags(tags.map((tag) => tag.name));
      } catch {
        /* The problem save is authoritative; tag suggestions can refresh later. */
      }
      return saved;
    } catch (e) {
      if (e?.status === 404) {
        setProblems((prev) => prev.filter((p) => p.id !== id));
      } else {
        setProblems((prev) => prev.map((p) => (p.id === id ? before : p)));
        notify(errorText(e));
      }
      return null;
    }
  };

  const deleteProblem = async (id) => {
    const before = problems;
    setProblems((prev) => prev.filter((p) => p.id !== id));
    try {
      await problemService.remove(id);
      notify("Problem deleted", "success");
    } catch (e) {
      if (e?.status === 404) {
        setProblems((prev) => prev.filter((p) => p.id !== id));
        return;
      }
      setProblems(before);
      notify(errorText(e));
    }
  };

  const deleteProblemTag = async (problemId, tagName) => {
    const before = problems.find((p) => p.id === problemId);
    if (!before) return;
    setProblems((prev) =>
      prev.map((p) =>
        p.id === problemId
          ? { ...p, tags: (p.tags ?? []).filter((t) => t !== tagName) }
          : p,
      ),
    );
    try {
      const saved = await problemService.removeTag(problemId, tagName);
      setProblems((prev) => prev.map((p) => (p.id === problemId ? saved : p)));
      try {
        const tags = await tagService.getAll();
        setAllTags(tags.map((tag) => tag.name));
      } catch {
        /* Keep the saved problem even if refreshing suggestions fails. */
      }
    } catch (e) {
      if (e?.status === 404) {
        try {
          const current = await problemService.getById(problemId);
          setProblems((prev) =>
            prev.map((p) => (p.id === problemId ? current : p)),
          );
        } catch {
          setProblems((prev) => prev.filter((p) => p.id !== problemId));
        }
      } else {
        setProblems((prev) =>
          prev.map((p) => (p.id === problemId ? before : p)),
        );
        notify(errorText(e));
      }
    }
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
        {allTags.map((t) => (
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
