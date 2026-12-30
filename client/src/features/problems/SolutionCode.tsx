import { Component, lazy, Suspense, type ReactNode } from "react";
import { CODE_LANGUAGES } from "./codeLanguages";
import { PROBLEM_TEXT_LIMIT } from "./validate";

const CodeEditor = lazy(() => import("./CodeEditor"));

// Keeps the code editable when the editor download fails.
class EditorBoundary extends Component<
  {
    value: string;
    onChange: (code: string) => void;
    children: ReactNode;
  },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { value, onChange } = this.props;
    return (
      <div className="pr-code-fallback">
        <textarea
          className="pr-field mono"
          aria-label="Solution code"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <p className="pr-muted" role="status">
          The code editor could not load. Reload the page to try again.
        </p>
      </div>
    );
  }
}

export const SolutionCode = ({
  code,
  language,
  onCodeChange,
  onLanguageChange,
}: {
  code: string;
  language: string;
  onCodeChange: (code: string) => void;
  onLanguageChange: (language: string) => void;
}) => (
  <div className="pr-code">
    <div className="pr-code-header">
      <h4>Solution code</h4>
      <label>
        Language
        <select
          className="pr-field"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
        >
          {/* Disabled while there is code, so picking it cannot delete the code. */}
          <option value="" disabled={code.trim() !== ""}>
            No code
          </option>
          {CODE_LANGUAGES.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>
      </label>
    </div>
    {language && (
      <div className="pr-code-body">
        <EditorBoundary value={code} onChange={onCodeChange}>
          <Suspense
            fallback={<div className="pr-code-loading">Loading editor...</div>}
          >
            <CodeEditor
              value={code}
              language={language}
              onChange={onCodeChange}
            />
          </Suspense>
        </EditorBoundary>
        <small
          className={`pr-char-count ${code.length > PROBLEM_TEXT_LIMIT ? "invalid" : ""}`}
          aria-live="polite"
        >
          {code.length.toLocaleString()} /{" "}
          {PROBLEM_TEXT_LIMIT.toLocaleString("en-US")} characters
        </small>
      </div>
    )}
  </div>
);
