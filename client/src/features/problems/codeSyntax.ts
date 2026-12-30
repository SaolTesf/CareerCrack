import { cpp } from "@codemirror/lang-cpp";
import { go } from "@codemirror/lang-go";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import type { LanguageSupport } from "@codemirror/language";
import type { Parser } from "@lezer/common";

const EXTENSIONS: Record<string, () => LanguageSupport> = {
  python,
  java,
  javascript: () => javascript({ jsx: true }),
  typescript: () => javascript({ typescript: true }),
  cpp,
  go,
};

export const languageExtension = (id: string) => EXTENSIONS[id]();

// { from, to } of each error, in document order, one per start position.
// toOriginal maps parsed positions back to the user's code.
const parseErrors = (
  parser: Parser,
  code: string,
  toOriginal = (position: number) => position,
) => {
  const errors = new Map<number, { from: number; to: number }>();
  parser.parse(code).iterate({
    enter: (node) => {
      if (!node.type.isError) return;
      const from = toOriginal(node.from);
      if (!errors.has(from))
        errors.set(from, { from, to: toOriginal(node.to) });
    },
  });
  return [...errors.values()];
};

// The Java parser rejects methods outside a class, which is how LeetCode-style
// answers are often pasted. Parse them inside a class, below any imports.
const parseErrorsInClass = (parser: Parser, code: string) => {
  const at = code.match(/^(?:\s*(?:import|package)\b[^;\n]*;)*/)![0].length;
  const open = " class _ {\n";
  const wrapped = code.slice(0, at) + open + code.slice(at) + "\n}";
  const toOriginal = (position: number) =>
    position <= at
      ? position
      : Math.min(code.length, Math.max(at, position - open.length));
  return parseErrors(parser, wrapped, toOriginal);
};

// Finds structural mistakes only, such as a missing bracket. Lines start at 1.
export const findSyntaxErrors = (code: string, id: string) => {
  if (!code.trim()) return [];
  const { parser } = languageExtension(id).language;
  let errors = parseErrors(parser, code);
  if (id === "java" && errors.length > 0) {
    const inClass = parseErrorsInClass(parser, code);
    if (inClass.length < errors.length) errors = inClass;
  }
  return errors.map(({ from, to }) => ({
    from,
    to,
    line: code.slice(0, from).split("\n").length,
  }));
};
