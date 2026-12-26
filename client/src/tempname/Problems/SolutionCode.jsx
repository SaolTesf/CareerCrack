import React, { Component, lazy, Suspense } from "react";
import { CODE_LANGUAGES } from "./codeLanguages";

const MAX_CODE_LENGTH = 20000;
const CodeEditor = lazy(() => import("./CodeEditor"));

// Keeps the code editable when the editor download fails.
class EditorBoundary extends Component {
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
          className={`pr-char-count ${code.length > MAX_CODE_LENGTH ? "invalid" : ""}`}
          aria-live="polite"
        >
          {code.length.toLocaleString()} / 20,000 characters
        </small>
      </div>
    )}
  </div>
);
