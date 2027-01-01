# CollegeFlow

An interactive map of 2027 UNSW undergraduate course prerequisites. Choose a degree or double degree with its majors and minors, and it draws their courses. It covers UNSW Sydney's undergraduate degrees and double degrees.

## Put it online

The site is at https://collegeflow-au.github.io/unsw/. `public/index.html` is all of it, with no server or database. GitHub Pages publishes the `public` folder after every push to `main` in the public repository, once the checks pass (`.github/workflows/check.yml`). Any other static host works too.

The page loads the Mermaid library (jsDelivr) and its fonts (Google Fonts) from the internet.

## Change it

Needs Node 18 or later, with nothing to install. After any edit, run:

    node build.mjs

| File                     | What it holds                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------- |
| `src/courses/*.txt`      | One course per line: `code\|title\|terms\|Handbook wording\|UOC if not 6\|`           |
| `src/conditions.txt`     | Conditions written out by hand where the wording can't be read automatically          |
| `src/shared-wording.txt` | Wording shared by many courses, such as honours entry                                 |
| `src/current-codes.txt`  | Codes offered in 2027, used to spot retired ones                                      |
| `src/degrees/*.txt`      | The degrees, their majors and minors, and UNSW's rules for combining them (see below) |
| `src/page.html`          | The page's fixed parts: header, chart area and buttons                                |
| `src/styles/`            | How it looks. Colours and sizes are all in `tokens.css` (see `STYLE.md`)              |
| `src/logic/`             | The rules: conditions, which courses to show, positions and arrows                    |
| `src/ui/`                | The page's scripts: drawing, side panel, search, dragging and saved marks             |

In terms, `S123` means Summer and Terms 1 to 3. In conditions, `&` is and, `|` is or, `~` starts "before or in the same term", `:CR` means a credit, quoted text is a non-course condition, and `!"..."` is who can't enrol.

Most degrees come from `src/faculties/` (see "The whole Handbook"). The files in `src/degrees/` hold what a person has written or corrected, and win over it. They are lists of sections that start with `[CODE] Title`:

- `programs.txt`: what each degree asks for besides a major. A double degree uses two of these. The heading goes on with the short name shown on the chart, the UOC of its own courses (the Handbook's "disciplinary component"), then other names people may search for.
- `majors.txt`: each major and minor, written the same way. The heading ends with its short name and its UOC. A code that ends in 2, such as `FINSA2`, is a minor.
- `degrees.txt`: each degree or double degree, its UOC, and the majors it offers. `3543|Economics majors|0-2|ECONT1 ECONU1` means none, one or two of these. A line with only a program code offers no majors. Minors have lists of their own. A line can end with `|with Other business majors`, for a limit shared with that list (`A + B` for several), with `|or a second from Arts majors`, for a minor that a second major can replace, with `|instead of a second from Science majors`, for minors that a second major rules out, or with `|ask ...`, for a warning to show with the list. A list named "Honours year" is chosen like a major, but isn't one.
- `combinations.txt`: one rule per line, `kind|when|...|words`. The words show in the side panel.
- `lists.txt`: `3409|minor|Minors|Arts minors` gives the Handbook's list named "Minors" a clearer name, and may add the same endings. `3970|unlisted|Science minors|0-2|codes` adds minors to a half of a double degree whose page doesn't list any.
- `left-out.txt`: `7016=A preparation program` leaves out a degree, major or minor, and says why.
- `short-names.txt`: `BIOCM1=Cell biology` is the name that goes on the chart for a major that comes from `src/faculties/`.
- `exclusions.txt`: `MATH1131|ECON1202 MATH1141` means UNSW gives no credit for MATH1131 together with either of the others. It comes from the "exclusion" and "eqivalents" (sic) parts of each Handbook course page, and is used to see how majors and minors fit. `node tools/handbook/exclusions.mjs <folder of raw pages>` makes it.

In the first two, a line is `kind|UOC|name|codes`, and may end with `|words` for its finer print. The names are the Handbook's where it has one. `core` means all of them, `pick` one of them, `elective` a choice, and `list` a choice shown only in the side panel. With `honours-` in front, it belongs to an honours year, which has its own button. `note|words` adds a sentence. `least|6|codes|words` and `most|6|codes|words` are about the line above them: at least, or at most, 6 UOC of it comes from these courses.

| Rule                                         | What it does                                                                                                      |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `drop\|when\|where\|courses\|words`          | These courses aren't needed in these programs or majors                                                           |
| `swap\|when\|where\|course\|others\|words`   | Others take its place. `A B` is a choice and `A+B` is both                                                        |
| `covers\|when\|where\|course\|others\|words` | The same, but only if another part of the degree already has one of them. All the others are tagged either way    |
| `tag\|when\|courses\|tag\|words`             | Puts a tag on these courses                                                                                       |
| `shared\|when\|courses\|tag\|words`          | Puts a tag on those that two chosen majors both list. `*` is any course                                           |
| `both\|when\|courses\|tag\|words`            | Like `tag`, for courses that count to two majors whatever the limit                                               |
| `note\|when\|words`                          | Only shows the words                                                                                              |
| `overlap\|when\|2\|words`                    | How many courses two of the majors can share. `0 at Level 3` limits only that level                               |
| `separate\|when\|minor\|majors\|words`       | The minor's courses can't also count to a major, or to a named program. `*` is any minor, or any major            |
| `outside\|when\|courses\|words`              | These courses can't be general education                                                                          |
| `reserve\|when\|24\|words`                   | UOC the degree needs for something the page doesn't list                                                          |
| `level-one\|when\|72\|words`                 | The most UOC of Level 1 courses in the degree                                                                     |
| `apart\|A/B C/D\|words`                      | One from the first group and one from the second can't be chosen together. `3409 A/B C/D` is only in that program |
| `credit\|when\|12\|words`                    | UOC that count twice, beyond the courses the page can see are shared                                              |
| `faculty\|when\|words`                       | Only courses of its own faculty fill each half of the degree                                                      |

`when` lists what must be chosen, separated by spaces: a program or major, `A/B` for either, `2:A/B/C` for two of them, and `degree:3521` for that exact degree.

The kinds from `overlap` down are used only to work out how a minor fits.

`ARCHITECTURE.md` says where everything else is.

## The whole Handbook

`src/faculties/` holds every undergraduate course, degree, major and minor, one folder for each faculty that UNSW says owns them. The page takes from them whatever `src/courses/` and `src/degrees/` don't have: every degree except those of UNSW Canberra and those in `src/degrees/left-out.txt`, their majors, honours years and minors, and every course leading into those.

| File                | What it holds                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `courses.txt`       | Like `src/courses/*.txt`, and then the school, any calendar other than the usual terms, and the UOC of all terms together for a course that runs over several |
| `conditions.txt`    | Like `src/conditions.txt`                                                                                                                                     |
| `programs.txt`      | What each degree asks for                                                                                                                                     |
| `degrees.txt`       | Each degree and double degree, and the majors it offers                                                                                                       |
| `degree-minors.txt` | The minors each degree offers                                                                                                                                 |
| `majors.txt`        | What each major and honours specialisation asks for                                                                                                           |
| `minors.txt`        | What each minor asks for                                                                                                                                      |
| `combinations.txt`  | How a double degree differs from its two degrees                                                                                                              |
| `schools.txt`       | Which school owns what                                                                                                                                        |
| `to-check.txt`      | What still needs a person, with the reason. Lines marked `gap` are codes with no page, which nobody can settle but UNSW                                       |

The degree files are written like the ones in `src/degrees/`, with the Handbook's full title in place of a short name.

To make them again for another year, in a folder outside the project:

    node tools/handbook/download.mjs 2028 ../handbook-2028
    node tools/handbook/translate.mjs ../handbook-2028

The first takes about two and a half hours, because it asks for one page every 2 seconds. If it stops, run it again and it carries on. The second takes a few seconds and says how much there is to check. Read each line of `to-check.txt` against the Handbook, write the answer in `tools/handbook/readings/`, and run the second command again. Never edit `src/faculties/` by hand, because the next run replaces it.

## Check it

The checks need Node 22.22.2 or later (or 24.15 or later). Once, in a new copy of the project:

    npm install
    npx playwright install chromium

| Command          | What it does                                                        |
| ---------------- | ------------------------------------------------------------------- |
| `npm start`      | Shows the page at http://localhost:3000                             |
| `npm run check`  | Checks the code and the course data. Runs by itself on every commit |
| `npm run e2e`    | Tests the page in a real browser                                    |
| `npm run format` | Tidies the formatting                                               |

To prove a change moved nothing on the chart, run `npm run drawing:record` before it and
`npm run drawing:compare` after it.

## What is saved

Everything is kept in each visitor's own browser (`localStorage`), so it doesn't follow them to another device unless they take it there with "Copy my plan", which puts everything but the moved boxes in a link. The plan is in the part of the address after the `#`, which browsers don't send to any server. Only `src/ui/saved-marks.js` reads and writes it.

| Name           | What it holds                                                                                                           |
| -------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `prereq-marks` | The courses marked completed, taking now or planned, including those chosen from a minor                                |
| `prereq-view`  | The degree, the majors, the minors and the buttons that are on                                                          |
| `prereq-moves` | How far each dragged box is from its usual place, kept apart for each combination of degree, majors, minors and buttons |
| `prereq-uni`   | The university chosen on the first visit                                                                                |
| `prereq-look`  | Light or dark, once chosen                                                                                              |

Renaming one of these, or changing the shape of what it holds, loses what visitors have saved there.

## Keep in mind

- Course data was read from the 2027 UNSW Handbook on 23 December 2026 and needs refreshing each year.
- The side panel quotes the Handbook's enrolment wording. Keep it exact and credited to UNSW.
- The page uses UNSW-style colours but no logo, and says it isn't an official UNSW page. Keep that line.

## Licence

The code is free to use, change and share for anything that isn't commercial, under the PolyForm Noncommercial licence in `LICENSE`. That doesn't cover the course and degree information, which comes from the [UNSW Handbook](https://www.handbook.unsw.edu.au) and belongs to UNSW: what is in `src/courses/`, `src/degrees/`, `src/faculties/`, `src/conditions.txt`, `src/shared-wording.txt` and `tools/handbook/readings/`, and the copy of it in `public/index.html`.

CollegeFlow is free, isn't run for profit and isn't an official UNSW page. Check the Handbook itself before you enrol.
