import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default defineConfig([
  globalIgnores(["build", "coverage", ".firebase"]),
  {
    files: ["**/*.{js,jsx}"],
    extends: [js.configs.recommended, reactHooks.configs.flat.recommended],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Becomes an error once the pages load their data through a data library.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  {
    files: ["*.config.js"],
    languageOptions: { globals: globals.node },
  },
]);
