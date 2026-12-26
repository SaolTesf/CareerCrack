import React, { useCallback, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { linter, lintGutter } from "@codemirror/lint";
import { Prec } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { findSyntaxErrors, languageExtension } from "./codeSyntax";

const CHECK_DELAY = 400;
const MAX_LISTED_LINES = 5;

// The editor turns every line break into "\n".
const normalizeBreaks = (code) => code.replace(/\r\n?/g, "\n");

const describeErrors = (errors) => {
  if (errors.length === 0) return "No syntax errors found";
  const lines = [...new Set(errors.map((e) => e.line))];
  const listed = lines.slice(0, MAX_LISTED_LINES).join(", ");
  return (
    `${errors.length} syntax ${errors.length === 1 ? "error" : "errors"}: ` +
    `${lines.length === 1 ? "line" : "lines"} ${listed}` +
    (lines.length > MAX_LISTED_LINES ? "..." : "")
  );
};

// Loaded lazily, because CodeMirror is large.
const CodeEditor = ({ value, language, onChange }) => {
  // Remembers what was checked, so an old result is never shown for newer code.
  const [checked, setChecked] = useState(null);

  const extensions = useMemo(
    () => [
      languageExtension(language),
      Prec.high(lintGutter()), // left of the line numbers
      EditorView.contentAttributes.of({ "aria-label": "Solution code" }),
      linter(
        (view) => {
          const code = view.state.doc.toString();
          const errors = findSyntaxErrors(code, language);
          setChecked({ code, language, errors });
          return errors.map(({ from, to }) => ({
            from,
            to,
            severity: "error",
            message: "Syntax error",
          }));
        },
        { delay: CHECK_DELAY },
      ),
    ],
    [language],
  );
  const handleChange = useCallback((code) => onChange(code), [onChange]);

  let status = "";
  if (value.trim()) {
    const upToDate =
      checked?.language === language && checked.code === normalizeBreaks(value);
    status = upToDate ? describeErrors(checked.errors) : "Checking syntax...";
  }

  return (
    <>
      <CodeMirror
        className="pr-code-editor"
        value={value}
        extensions={extensions}
        onChange={handleChange}
        minHeight="200px"
        maxHeight="480px"
      />
      <div className="pr-code-info">
        <div
          className={`pr-code-status ${status.includes(":") ? "invalid" : ""}`}
          aria-live="polite"
        >
          {status}
        </div>
        <div className="pr-muted">Press Esc, then Tab to leave the editor</div>
      </div>
    </>
  );
};

export default CodeEditor;
