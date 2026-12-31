import { useCallback, useState, type ChangeEvent } from "react";
import type { Problem } from "../api";
import { SolutionCode } from "../SolutionCode";
import { PROBLEM_TEXT_LIMIT } from "../validate";

const limit = PROBLEM_TEXT_LIMIT.toLocaleString("en-US");

const CharCount = ({ text }: { text: string }) => (
  <small
    className={`pr-char-count ${text.length > PROBLEM_TEXT_LIMIT ? "invalid" : ""}`}
    aria-live="polite"
  >
    {text.length.toLocaleString()} / {limit} characters
  </small>
);

const fieldsOf = (problem: Problem) => ({
  externalLink: problem.externalLink ?? "",
  description: problem.description ?? "",
  solution: problem.solution ?? "",
  code: problem.code ?? "",
  codeLanguage: problem.codeLanguage ?? "",
});

// Tags, link, description and solution for one problem.
export const DetailPanel = ({
  problem,
  onSave,
  onDeleteProblemTag,
}: {
  problem: Problem;
  // answers with what was saved, or null when nothing was
  onSave: (changes: Partial<Problem>) => Promise<Problem | null>;
  onDeleteProblemTag: (tag: string) => void;
}) => {
  const [form, setForm] = useState(() => fieldsOf(problem));
  const [tagInput, setTagInput] = useState("");
  const tags = problem.tags ?? [];
  const keys = Object.keys(form) as (keyof typeof form)[];
  const dirty = keys.some((k) => form[k] !== (problem[k] ?? ""));
  const tooLong =
    form.description.length > PROBLEM_TEXT_LIMIT ||
    form.solution.length > PROBLEM_TEXT_LIMIT ||
    form.code.length > PROBLEM_TEXT_LIMIT;
  const setValue = (k: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [k]: value }));
  const set =
    (k: keyof typeof form) =>
    (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValue(k, e.target.value);
  const setCode = useCallback(
    (code: string) => setForm((f) => ({ ...f, code })),
    [],
  );

  const addTag = () => {
    const t = tagInput.trim();
    setTagInput("");
    if (t && !tags.some((x) => x.toLowerCase() === t.toLowerCase()))
      void onSave({ tags: [...tags, t] });
  };

  return (
    <div className="pr-detail">
      <div className="wide">
        <h4>Tags</h4>
        <div className="pr-tag-input">
          {tags.map((t) => (
            <span key={t} className="pr-tag">
              {t}
              <button
                type="button"
                aria-label={`Remove tag ${t}`}
                onClick={() => onDeleteProblemTag(t)}
              >
                ×
              </button>
            </span>
          ))}
          <input
            className="pr-field"
            list="pr-tag-options"
            placeholder="Add a tag, press Enter"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTag()}
          />
        </div>
      </div>
      <div className="wide">
        <h4>Link</h4>
        <input
          className="pr-field"
          placeholder="https://"
          value={form.externalLink}
          onChange={set("externalLink")}
        />
      </div>
      <div>
        <h4>Description</h4>
        <textarea
          className="pr-field"
          placeholder="What is the problem asking?"
          value={form.description}
          onChange={set("description")}
        />
        <CharCount text={form.description} />
      </div>
      <div>
        <h4>Solution notes</h4>
        <textarea
          className="pr-field mono"
          placeholder="Approach, complexity..."
          value={form.solution}
          onChange={set("solution")}
        />
        <CharCount text={form.solution} />
      </div>
      <div className="wide">
        <SolutionCode
          code={form.code}
          language={form.codeLanguage}
          onCodeChange={setCode}
          onLanguageChange={(language) => setValue("codeLanguage", language)}
        />
      </div>
      <div className="wide pr-detail-actions">
        <button
          type="button"
          className="pr-btn primary"
          disabled={!dirty || tooLong}
          onClick={async () => {
            const saved = await onSave({
              ...form,
              externalLink: form.externalLink.trim(),
            });
            // After a failed save, keep what was typed so it can be retried.
            if (saved) setForm(fieldsOf(saved));
          }}
        >
          Save changes
        </button>
        {problem.updatedAt && (
          <span className="pr-muted">
            Last updated {new Date(problem.updatedAt).toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
};
