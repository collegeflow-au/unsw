// ESLint: catches mistakes and enforces the project's rules (see "Code conventions" in CLAUDE.md).
// Run with: npm run lint
import js from "@eslint/js";
import globals from "globals";

// Size limits, counted in lines including blanks and comments.
const MAX_FILE_LINES = 370;
const MAX_FUNCTION_LINES_WARN = 75;

// Names that only exist in a browser. Rules files (src/logic/) may not use them.
const BROWSER_ONLY = ["document", "window", "localStorage", "sessionStorage", "navigator", "fetch"];

const STORAGE = ["localStorage", "sessionStorage"];
const USE_SAVED_MARKS = "Only src/ui/saved-marks.js may touch saved marks. Use its functions.";

export default [
  { ignores: ["public/", "home/"] },
  js.configs.recommended,

  // Code that runs in the browser
  { files: ["src/**/*.js"], languageOptions: { globals: globals.browser } },
  // The build, tools, tests and config files run in Node
  {
    files: ["*.{js,mjs}", "tools/**/*.mjs", "tests/**/*.js"],
    languageOptions: { globals: globals.node },
  },
  // Browser tests run in Node, but the bits they hand to the page run in the browser
  {
    files: ["e2e/**/*.js"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },

  // House rules for everything
  {
    rules: {
      eqeqeq: "error", // always === and !==
      "no-var": "error", // const and let only
      "prefer-const": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // A file over the limit fails the check: split it along its sections. A long function is
      // only a warning: it is probably doing two jobs.
      "max-lines": ["error", { max: MAX_FILE_LINES }],
      "max-lines-per-function": ["warn", { max: MAX_FUNCTION_LINES_WARN }],
    },
  },
  {
    files: ["tests/**/*.js", "e2e/**/*.js"],
    rules: { "max-lines": "off", "max-lines-per-function": "off" },
  },

  // Colours in scripts (the icons, the arrows) come from src/styles/tokens.css too
  {
    files: ["src/**/*.js"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...["Literal[value=/#[0-9a-f]{6}/i]", "TemplateElement[value.raw=/#[0-9a-f]{6}/i]"].map(
          (selector) => ({
            selector,
            message: "Use a colour from src/styles/tokens.css, such as var(--colour-done).",
          }),
        ),
      ],
    },
  },

  // Saved marks: one file reads and writes them, so a change to how they are kept is made in one
  // place and can't lose anyone's marks by accident.
  {
    files: ["src/**/*.js"],
    // The front page has none of the chart's code, so what it keeps has a file of its own.
    ignores: ["src/ui/saved-marks.js", "src/home/saved-uni.js"],
    rules: {
      "no-restricted-globals": [
        "error",
        ...STORAGE.map((name) => ({ name, message: USE_SAVED_MARKS })),
      ],
      "no-restricted-properties": [
        "error",
        ...STORAGE.map((property) => ({ property, message: USE_SAVED_MARKS })),
      ],
    },
  },

  // The rules layer: reading conditions, choosing courses, working out positions and arrows. It
  // never touches the page, so every rule can be tested without a browser.
  {
    files: ["src/logic/**/*.js"],
    rules: {
      "no-restricted-globals": [
        "error",
        ...BROWSER_ONLY.map((name) => ({
          name,
          message: "This file must stay pure: no page, storage or network access in here.",
        })),
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "(^|/)ui/",
              message: "logic/ files may not use ui/. Pass what they need in as arguments.",
            },
          ],
        },
      ],
    },
  },
];
