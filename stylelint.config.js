// Stylelint: catches mistakes in the CSS (see "Code conventions" in CLAUDE.md).
// Run with: npm run lint:css

// A kebab-case word group: "course-card", "any-one-of".
const WORDS = "[a-z][a-z0-9]*(?:-[a-z0-9]+)*";
// Class names Mermaid gives the boxes and arrows it draws. We can't rename these.
const MERMAID = "nodeLabel|edgeLabel|edgePaths";

// A raw length or time: 8px, 0.2s, 1.5em. Digits inside a token's name (--space-8) don't count.
const RAW_UNIT = /(?<![\w-])\d*\.?\d+(?:px|em|rem|ms|s)\b/;
// Everything that must come from src/styles/tokens.css. Positions (top, left, inset), translate,
// grid columns and media-query breakpoints are not guarded: they are layout, not design values.
const DESIGN_PROPERTIES = [
  "/^(padding|margin|gap|row-gap|column-gap)(-|$)/",
  "/^(min-|max-)?(width|height)$/",
  "/^border(-.+)?-radius$/",
  "/^(border|outline)(-top|-right|-bottom|-left)?(-width)?$/",
  "outline-offset",
  "box-shadow",
  "/^(transition|animation)(-duration|-delay)?$/",
  "font",
  "font-size",
  "line-height",
  "letter-spacing",
];
const REFUSE_RAW_UNIT = Object.fromEntries(DESIGN_PROPERTIES.map((p) => [p, [RAW_UNIT]]));
// Values for these must be a token (or a plain keyword / 0 / 1 where noted).
const MUST_BE_TOKEN = {
  "font-family": [/^(?!var\(|inherit$)/],
  "font-weight": [/^(?!var\(|inherit$|normal$)/],
  "z-index": [/^(?!var\(|auto$|0$)/],
  opacity: [/^(?!var\(|inherit$|0$|1$)/],
};

export default {
  extends: ["stylelint-config-recommended"],
  rules: {
    // Class names follow BEM (Block, Element, Modifier), each part kebab-case:
    //   .course-card              a block: a stand-alone piece of the page
    //   .course-card__title       an element: a part of that block (two underscores)
    //   .course-card--done        a modifier: a version or state of the block (two dashes)
    "selector-class-pattern": [
      `^(?:${WORDS}(?:__${WORDS})?(?:--${WORDS})?|${MERMAID})$`,
      {
        message: (name) =>
          `Class "${name}" should follow BEM: block, block__element or block--modifier (kebab-case)`,
      },
    ],
    // Design values live in src/styles/tokens.css only, so the look taken from UNSW (STYLE.md) is
    // written once and can't drift.
    "color-no-hex": true,
    "color-named": "never",
    "function-disallowed-list": [
      "rgb",
      "rgba",
      "hsl",
      "hsla",
      "hwb",
      "lab",
      "lch",
      "oklab",
      "oklch",
    ],
    "declaration-property-value-disallowed-list": { ...REFUSE_RAW_UNIT, ...MUST_BE_TOKEN },
  },
  overrides: [
    {
      files: ["**/tokens.css"],
      rules: {
        "color-no-hex": null,
        "color-named": null,
        "function-disallowed-list": null,
        "declaration-property-value-disallowed-list": null,
      },
    },
  ],
};
