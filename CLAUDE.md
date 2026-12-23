# CollegeFlow: instructions for Claude Code

An interactive map of UNSW course prerequisites. It is one static page with no accounts and no
server, made from text files by `node build.mjs`. Read `HANDOVER.md` (design decisions, known
limits), `ARCHITECTURE.md` (where everything is and how the drawing works) and `README.md` (files
and data format) before changing anything.

## Working with the owner

- Explain what you did in plain words, avoid jargon, and say what to click or check.
- The owner decides the product. If something is ambiguous, stop and ask rather than guess.
- The "Design decisions to keep" in `HANDOVER.md` change only with the owner's say-so, and the file
  is updated in the same commit.

## How we work

- One step at a time. Don't build ahead "while you're there". At the end of a step, make sure it
  runs, show the owner how to try it, and wait for an OK before the next.
- Commit after each working step with a clear message, so any step can be rolled back.
- Before adding a feature, say in plain words where its parts will go. If it doesn't fit the layout
  below, agree the placement first.
- Say clearly when a change touches saved marks. They live in each visitor's own browser under the
  name `prereq-marks`, so renaming it or changing its shape loses them unless the old marks are
  carried over.

## Checks

- `npm run check` runs lint, formatting, unused code, copied code and the quick tests in `tests/`.
  The commit hook runs it and refuses the commit if it fails. Never bypass it with `--no-verify`.
- `npm run format` fixes formatting.
- `npm run e2e` tests the page in a real browser. It is too slow for the hook, so run it before
  committing any change to the page, its styles, its data or the build, and say that it passed.
- For a change that must not move anything, run `npm run drawing:record` before it and
  `npm run drawing:compare` after it.
- Fix the cause of a failing test. Never delete, skip or loosen a test to get past it.
- After any change in `src/`, run `npm run build` and commit `public/index.html` with it. Never edit
  `public/` by hand.

## Code conventions

ESLint, Prettier and Stylelint enforce most of this.

- **Layout:** `src/logic/` holds the rules (reading conditions, choosing which courses to show,
  working out positions and arrows) and never touches the page, storage or network. `src/ui/` holds
  the page. Only `src/ui/saved-marks.js` reads and writes the saved marks. Update `ARCHITECTURE.md`
  in the same commit when a file is added, moved or given a different job.
- **Scripts share one scope** once built, so a name at the top level of a file must be used only
  once across `src/logic/` and `src/ui/`. Import as `import { name } from "./file.js"`, without
  renaming. The build stops and says so if either rule is broken.
- **Style:** `const` by default, `let` only when reassigned, never `var`, always `===`.
  `camelCase` for functions and variables, `UPPER_SNAKE_CASE` for fixed constants, `kebab-case` for
  file names. Functions start with a verb. Use full words, not single letters.
- **Size:** files stay under 370 lines (the check fails past that) and functions under 75 (a
  warning). Split along natural sections before reaching the limit.
- **Comments** say why, not what. Every file starts with a comment saying what it is for.
- **HTML:** use the element that matches the job (`button`, `nav`, `h2`), never a `div` with a
  `role` when a real element exists. The boxes Mermaid draws are the one exception.
- **CSS:** the look follows UNSW, as recorded in `STYLE.md`. Every colour, font, size, space, corner,
  layer and shadow comes from `src/styles/tokens.css`, in the CSS and in scripts. Reuse a token
  before adding one. Class names follow BEM (`.course-card`, `.course-card__title`,
  `.course-card--done`). One file per area of the page.
- **Text from the data** goes into the page escaped (`esc`) or as `textContent`, never raw.
- **Dependencies:** development tools only. Mermaid is the only library that ships to visitors, and
  it stays pinned to an exact version. Ask the owner before adding anything else that ships.

## Data

- The course data belongs to a Handbook year. When it is refreshed, update the year and the "read
  on" date everywhere they appear (the page, `README.md`, `HANDOVER.md`).
- Read the Handbook slowly, about one request every 2 seconds.
- Wording the build can't read goes in `src/conditions.txt`. Never guess what a condition means:
  list the unclear ones for the owner.

## Public promises

- The page keeps the line saying it isn't an official UNSW page, and never uses UNSW's logo.
- It collects nothing about visitors. Ask the owner before adding analytics, accounts, outside
  services or anything else that sends information away, and describe it on the page if the answer is yes.
- The repository may be public: no keys, passwords, private notes or personal details in any file
  or commit.
