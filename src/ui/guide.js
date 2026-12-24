// The side panel when no course is selected: the degree and your progress, how to read the chart, and
// what is covered.
import { writeDegreeDetails } from "./degree-details.js";
import { ICONS, unitsIcon } from "./icons.js";
import { catalogue } from "./page-data.js";
import { writeProgress } from "./progress.js";
import { chosenDegree } from "./view.js";

const KEY = [
  [ICONS.done, "Completed"],
  [ICONS.now, "Taking now"],
  [ICONS.plan, "Planned for later"],
  [ICONS.toDo, "Still to do. Courses alone get you in"],
  [unitsIcon(48), "Still to do. You also need this many units of credit first"],
  [
    ICONS.condition,
    "Still to do, with an additional prerequisite such as a mark or being in a certain program",
  ],
  ['<i class="key__line"></i>', "Required"],
  [
    '<i class="key__list">Any 1 of</i>',
    "Alternatives. Any one course or combination listed inside will do. With “(ask)”, your degree counts it in place of another one there, but the course’s own page doesn’t say so: ask UNSW",
  ],
  [
    '<i class="key__list key__list--minor">Minor</i>',
    "There only for your minor. A dashed box holds the courses to choose from",
  ],
  [
    '<i class="key__line key__line--alternative"></i>',
    "Runs from a course to a list that includes it. Shown when you point at or click a course, and between your own courses with “Planned courses” on",
  ],
  ['<i class="key__line key__line--same-term"></i>', "Can be taken in the same term"],
];

const writeKey = () =>
  `<div class="key">${KEY.map(
    ([sample, meaning]) => `<span class="key__sample">${sample}</span><span>${meaning}</span>`,
  ).join("")}</div>`;

const writeCoverage = () => `<h3 class="side-panel__heading">What’s covered</h3>
<p class="side-panel__note">${Object.keys(catalogue.courses).length} undergraduate courses from the 2027 UNSW Handbook, read on 23 December 2026: those in the degrees you can choose here, and the courses that lead into them. “Find a course” searches all of them.</p>
<p class="side-panel__note">The degrees are UNSW Sydney’s undergraduate degrees and double degrees, from every faculty. Not here: UNSW Canberra, UNSW Bengaluru, UNSW College, preparation programs and postgraduate degrees.</p>
<p class="side-panel__note">Minors are the ones the Handbook lists for these degrees.</p>
<p class="side-panel__note">Courses that rule each other out are taken into account for minors, but not drawn, so check the Handbook for those. Diploma-only courses and codes no longer in the 2027 list appear only in a course’s details.</p>
<p class="side-panel__note">A personal study aid in UNSW colours, not an official UNSW page.</p>`;

const writeProgressAlone = () =>
  `<h3 class="side-panel__heading">Your progress</h3>${writeProgress()}`;

export function writeGuide() {
  return `${writeDegreeDetails()}
<h2 class="side-panel__title">How to read it</h2>
<p>Arrows run from a course to every course that needs it. Click a box for its prerequisites and to mark where you’re up to.</p>
${writeKey()}
<p class="side-panel__note">Drag the background to move around, scroll or pinch to zoom, and drag a box to move it. Point at a course to see its arrows, including the ones for alternatives<span class="side-panel__wide-only">, or turn on “All alternative arrows” to see every one</span>. “Planned courses” fades everything except the courses you have marked, and shows the arrows between them.</p>
${chosenDegree() ? "" : writeProgressAlone()}
${writeCoverage()}`;
}
