# How it is put together

A map of the code, for finding the right file and for understanding how a drawing gets made. What was
decided about the design, and why, is in `HANDOVER.md`.

## The short version

`build.mjs` turns the text files, styles and scripts in `src/` into one file, `public/index.html`.
That file is the whole site. In the browser, Mermaid makes the boxes, then our own code puts them in
columns and draws every arrow again.

```
src/courses, conditions.txt ...  ->  build.mjs  ->  public/index.html
                                                        |
   degree and majors  ->  what they list  ->  which courses  ->  Mermaid's boxes  ->  positions  ->  arrows
   (ui/view)              (logic/requirements) (logic/contents)   (ui/chart)         (logic/layout)  (logic/arrows)
```

## Where things go

- **`src/home/`: the front page**, where a visitor chooses their university. It is built into
  `home/`, which is published one level above the UNSW chart (`public/`).
- **`icons/`: the logo**, as the icons for a tab and a phone's home screen. The build copies them
  beside `public/index.html`.
- **`src/logic/`: the rules.** Plain functions that take data and give back an answer. They never
  touch the page, storage or network, so `tests/` can try them without a browser.
- **`src/ui/`: the page.** Everything that reads or changes what is on screen.
- **`src/styles/`: the look.** One file for each area of the page, and `tokens.css` for every value.

`src/ui/` may use `src/logic/`, never the other way round. ESLint checks that.

## The rules: `src/logic/`

| File                       | Its job                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `conditions.js`            | Reads our notation and plain Handbook wording. Only the build uses it                 |
| `degree-files.js`          | Reads the files in `src/degrees/`, and adds majors from the faculty files. Build only |
| `expressions.js`           | Questions about a condition: its courses, its units, how far your marks meet it       |
| `levels.js`                | Which level a course is in                                                            |
| `moved-boxes.js`           | How far a visitor moved each box, and the name it is remembered by                    |
| `degree-search.js`         | Finds degrees by name, number or major, and the majors and minors that can be added   |
| `major-choice.js`          | How many majors and minors a degree allows, their honours years, and what is missing  |
| `major-fit.js`             | Whether the chosen majors fit the degree together, and which courses clash            |
| `plan-link.js`             | Writes a plan as the end of a web address, and reads it back                          |
| `faculties.js`             | Which faculty a degree and a course belong to                                         |
| `requirements.js`          | What the chosen degree and majors list, with the tags and notes that go with it       |
| `combination-rules.js`     | UNSW's rules for combining majors and degrees, applied to those lists                 |
| `stand-ins.js`             | Courses that count in place of others, and what that adds to an entry condition       |
| `choice-boxes.js`          | The choices in a minor as one box each, and how many of them have been made           |
| `minor-fit.js`             | How well a minor fits: what already counts, what can count twice, what is left        |
| `study-plan.js`            | The fewest courses that meet the degree and majors, and the elective room they leave  |
| `course-assignment.js`     | Fills lists of requirements with courses, each course once                            |
| `cheapest-flow.js`         | The method behind it: the cheapest way to send an amount along limited edges          |
| `catalogue.js`             | The course data, with the links between courses in both directions                    |
| `contents.js`              | Chooses the courses, "Any 1 of" boxes and arrows for a view                           |
| `mermaid-source.js`        | Writes the Mermaid code, for drawing and for "Copy Mermaid code"                      |
| `layout/layout.js`         | Puts the layout steps together, and spaces the columns                                |
| `layout/columns.js`        | Which column each box goes in                                                         |
| `layout/stops.js`          | Gives long arrows a stop in each column they pass                                     |
| `layout/order.js`          | The order in each column, chosen so that few arrows cross                             |
| `layout/heights.js`        | The height of each box, so that arrows run straight                                   |
| `arrows/nets.js`           | Groups each course's arrows into a trunk that splits near its targets, and routes it  |
| `arrows/routes.js`         | Finds a simple route, and smooths steps out of it                                     |
| `arrows/obstacles.js`      | Keeps arrows from running behind boxes                                                |
| `arrows/backwards.js`      | Arrows to a course in the same column or an earlier one                               |
| `arrows/curves.js`         | The shape of the curves                                                               |
| `arrows/arrows-between.js` | The arrows that link a set of courses to each other                                   |

A condition is a small tree. `(ECON1101|COMM1100)&"Program 3478"` becomes
`{ all: [{ any: ["ECON1101", "COMM1100"] }, { condition: "Program 3478" }] }`.

## The page: `src/ui/`

| File                | Its job                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------- |
| `main.js`           | Starts the page and connects every button to its action                                 |
| `actions.js`        | Everything a visitor can do: choose a degree, open a course, mark it, and so on         |
| `view.js`           | What the visitor is looking at: degree, majors, selected course, switches               |
| `saved-marks.js`    | The visitor's marks, view, moved boxes and look. The only file that touches saved data  |
| `page-data.js`      | The course data and text that the build put in the page                                 |
| `chart.js`          | The drawing: asks Mermaid for boxes, places them, draws the arrows                      |
| `labels.js`         | The HTML inside each box                                                                |
| `highlight.js`      | How boxes and arrows look when marked, selected or pointed at                           |
| `camera.js`         | Zoom and position                                                                       |
| `gestures.js`       | Mouse, touch and keyboard on the chart                                                  |
| `side-panel.js`     | The panel, which shows one of the next two, and whether it is open                      |
| `guide.js`          | The degree, "How to read it", and what's covered                                        |
| `course-details.js` | One course: marks, conditions, Handbook wording, what it leads to                       |
| `degree-picker.js`  | The degree box in the header: the search, and the chosen degree with its ×              |
| `major-row.js`      | The row under it: each half's majors and minors with their ×, and search boxes for more |
| `minor-details.js`  | Minors in the side panel: how a chosen one fits, and the ones that could be added       |
| `minor-fits.js`     | How each minor fits what is chosen, worked out once, and in a few words                 |
| `minor-box.js`      | What a minor's box says, and which of its options a click can choose                    |
| `switches.js`       | Shows which buttons under the chart are on, and when "Honours year" is offered          |
| `controls-row.js`   | The row of buttons under the chart: scrolling it, and showing when there is more        |
| `row-scroll.js`     | Lets a mouse wheel scroll a row sideways                                                |
| `degree-details.js` | The degree in the side panel: combination rules, and what each part asks for            |
| `progress.js`       | The progress bar and its count                                                          |
| `fold.js`           | Remembers which folding parts of the side panel are open                                |
| `search-box.js`     | How a search box with a list under it works                                             |
| `course-search.js`  | The course search box                                                                   |
| `course-chip.js`    | A course's code, name and mark, as a chip or as a row of a list                         |
| `look.js`           | The light and dark looks                                                                |
| `icons.js`          | The myPlan-style icons                                                                  |
| `plan-transfer.js`  | "Copy my plan", and opening the link it makes                                           |
| `plan-dialog.js`    | The box over the page about a plan's link                                               |
| `info-bubble.js`    | The bubble that the "i" beside "Copy my plan" opens                                     |
| `header-art.js`     | The thin shapes in the header                                                           |
| `dom.js`            | Small helpers                                                                           |

An action changes `view` or what is saved, then redraws what depends on it. The other files never
call an action themselves: `search-box.js` and `gestures.js` are handed a function to call instead.

## How a drawing is made

1. `actions.js` asks `requirements.js` what the degree and majors list, then `contents.js` which
   courses, list boxes and arrows the view needs.
2. `chart.js` hands them to Mermaid, which makes the boxes and measures their text.
3. `layout.js` puts the boxes in columns by level, orders each column so that few arrows cross, sets
   heights so that arrows run straight, and widens the gaps where arrows have to climb.
4. `nets.js` draws the arrows again. All arrows of one kind from a course share a trunk, which goes
   round boxes in its way and splits close to its targets.
5. After a drag, only the arrows that touch the moved box or pass near it are drawn again.

Mermaid is pinned to 11.4.1, because `chart.js` and the styles rely on the ids and class names it
gives its boxes and arrows. Test before upgrading.

## How a minor is fitted

1. `study-plan.js` finds the fewest courses that meet the degree and its majors. Some are compulsory.
   The rest each stand for a choice that several courses could make. It also works out what is left
   for electives.
2. `minor-fit.js` lists the places each of the minor's courses could count: the same course in the
   degree (free), a choice it could make there (free), or a new course. A rule can take a place away,
   such as "courses in this minor can't be part of a major", and a course that gives no credit beside
   one that is needed is marked as a clash.
3. `course-assignment.js` picks the cheapest way to complete the minor, with every list's least and
   most amounts. The new courses are then put into the electives, to see whether they fit the
   degree's UOC and its cap on Level 1 courses.

On the chart, each choice in a minor is one box. It stands among the courses of its level, so it has a
code like theirs (`PICK3001`). Clicking an option saves it as a planned course, and marked options are
drawn like any other course.

## The build

`build.mjs` reads the course files, stops on a condition it can't make sense of, and lists wording
that needs a line in `conditions.txt`. It also reads the degree files, and lists any code in them
that isn't in the data. `tools/read-data.mjs` finds those files: `src/degrees/` first, and then, through
`tools/faculty-degrees.mjs`, every degree in `src/faculties/` that isn't there or in `left-out.txt`. It joins the styles in the order of `src/styles/page.css`, and
the scripts starting from `src/ui/main.js`. Everything goes into `src/page.html` where it says
`<!-- build: ... -->`.

The joined scripts share one scope. That is why the site can stay a single file that also opens
straight from a folder, and why names at the top level of a file must be different everywhere.

## The Handbook scripts: `tools/handbook/`

These make the files in `src/faculties/` from the Handbook. They run by hand, once a year (`README.md`
says how). `download.mjs` saves the pages and `translate.mjs` turns them into our text files. What the
scripts can't be sure of is written down in `readings/` by a person, next to the Handbook's exact
words. When UNSW changes the words, the reading no longer applies and the item is flagged again.

| File                | Its job                                                                             |
| ------------------- | ----------------------------------------------------------------------------------- |
| `download.mjs`      | Saves every undergraduate page of one year, slowly, and carries on where it stopped |
| `translate.mjs`     | Reads the saved pages and writes one folder for each faculty                        |
| `library.mjs`       | Everything the saved pages say, read once                                           |
| `pages.mjs`         | Takes what we need out of one saved page                                            |
| `faculties.mjs`     | Which folder belongs to which faculty                                               |
| `course-files.mjs`  | The lines for courses and their conditions                                          |
| `wording/`          | Reads enrolment wording: `reading.mjs` uses the other files, one step each          |
| `degree-files.mjs`  | The lines for degrees, majors, minors and the rules of double degrees               |
| `structure.mjs`     | What one page asks for: core courses, choices, electives                            |
| `entries.mjs`       | Makes several lists that share one total agree with it                              |
| `amounts.mjs`       | How many units a list asks for, from the sentence and the number boxes              |
| `several-terms.mjs` | What a course is worth when it runs over several terms                              |
| `choices.mjs`       | How many majors or minors can be chosen                                             |
| `wide-rules.mjs`    | Lists given as a rule, such as "any level 3 Economics course"                       |
| `readings.mjs`      | Reads the files below, and applies them                                             |
| `readings/*.txt`    | What a person read: conditions, choices, degrees and majors, and double degrees     |

## The tests

| Where                          | What it checks                                                          |
| ------------------------------ | ----------------------------------------------------------------------- |
| `tests/data.test.js`           | The course files, and that `public/index.html` is up to date            |
| `tests/style.test.js`          | The values taken from UNSW                                              |
| `tests/degree-files.test.js`   | Reading the degree files, and that each degree, major and minor adds up |
| `tests/conditions.test.js`     | Reading conditions, and what marks meet                                 |
| `tests/requirements.test.js`   | Limits on majors, combination rules, and finding degrees and majors     |
| `tests/every-faculty.test.js`  | That every faculty's degrees are there, with the rules of their own     |
| `tests/minors.test.js`         | The rules of each minor, and that every one can be completed everywhere |
| `tests/moved-boxes.test.js`    | Remembering how far each box was moved                                  |
| `tests/contents.test.js`       | Which courses, boxes and arrows a view shows                            |
| `tests/arrows-between.test.js` | Which arrows link the marked courses                                    |
| `tests/plan-link.test.js`      | Writing and reading a plan's link, broken and made-up ones too          |
| `tests/drawing.test.js`        | The layout and arrow rules, on small charts                             |
| `tests/handbook-*.test.js`     | The scripts that read the Handbook, and the files they write            |
| `e2e/chart.spec.js`            | The real page against the design decisions, for a range of degrees      |
| `e2e/planned.spec.js`          | Fading all but the marked courses, and the arrows between them          |
| `e2e/minors.spec.js`           | Choosing a minor, and courses from its boxes                            |
| `e2e/saving.spec.js`           | What a visitor finds again after a reload                               |
| `e2e/side-panel.spec.js`       | Hiding the side panel and bringing it back                              |
| `e2e/uni-choice.spec.js`       | The front page: choosing a university, and who goes straight on         |
| `e2e/plan-link.spec.js`        | Taking a plan to another device, and the "i" beside the button          |
| `e2e/phones.spec.js`           | The buttons on a phone, and faults of iPhones or older browsers only    |
| `e2e/accessibility.spec.js`    | Automatic accessibility checks                                          |
| `e2e/drawing.spec.js`          | That a change moved nothing (`drawing:record`, then `drawing:compare`)  |
