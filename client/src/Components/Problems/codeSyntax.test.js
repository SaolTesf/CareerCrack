import { describe, expect, it } from "vitest";
import { LanguageSupport } from "@codemirror/language";
import { CODE_LANGUAGES } from "./codeLanguages";
import { findSyntaxErrors, languageExtension } from "./codeSyntax";

const lines = (code, id) => findSyntaxErrors(code, id).map((e) => e.line);

describe("findSyntaxErrors", () => {
  it.each([
    ["python", "class Solution:\n    def f(self, a):\n        return a\n"],
    ["java", "class Solution {\n  int f() { return 1; }\n}"],
    ["java", "public int f() { return 1; }"],
    ["java", "import java.util.*;\npublic int f() { return 1; }"],
    ["javascript", "const f = (a) => a?.b ?? 1;"],
    ["typescript", "function f(a: number[]): number { return a[0]!; }"],
    ["cpp", "#include <vector>\nint f(std::vector<int>& a) { return a[0]; }"],
    ["go", "func f(a []int) int {\n\treturn a[0]\n}"],
    ["python", "  \n"],
  ])("accepts valid %s", (id, code) => expect(lines(code, id)).toEqual([]));

  it.each([
    ["python", "def f(x)\n    return x\n", 1],
    ["java", "class A {\n  int f() { return 1 }\n}", 2],
    ["java", "import java.util.*;\npublic int f() { return 1 }", 2],
    ["javascript", "const a = 1;\nlet = = 3", 2],
    ["typescript", "function f(a: ): number {}", 1],
    ["cpp", "int f() { return 1 }", 1],
    ["go", "func f() { x := }", 1],
  ])("reports the line of broken %s", (id, code, line) =>
    expect(lines(code, id)[0]).toBe(line),
  );

  it("keeps positions inside the code when a Java method is unclosed", () => {
    const code = "public int f() { return 1;";
    const errors = findSyntaxErrors(code, "java");
    expect(errors.length).toBeGreaterThan(0);
    errors.forEach((e) => expect(e.to).toBeLessThanOrEqual(code.length));
  });

  it("reports one error per position in a wrapped Java method", () => {
    const code = "int f() { if (a) { return (1";
    const starts = findSyntaxErrors(code, "java").map((e) => e.from);
    expect(starts).toEqual([code.length]);
  });
});

it.each(CODE_LANGUAGES.map((l) => l.value))(
  "has an editor extension for %s",
  (id) => expect(languageExtension(id)).toBeInstanceOf(LanguageSupport),
);
