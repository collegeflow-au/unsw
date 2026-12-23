// The side panel for one course: its marks, its conditions, and what it leads to.
import {
  PROGRESS,
  mentionsMore,
  partsOf,
  progressTowards,
  readUnits,
  requiredParts,
} from "../logic/expressions.js";
import { listCompulsory, needsAsking } from "../logic/stand-ins.js";
import { handbookAddress } from "../logic/mermaid-source.js";
import { writeCourse } from "./course-chip.js";
import { escapeHtml } from "./dom.js";
import { ICONS, unitsIcon } from "./icons.js";
import { catalogue } from "./page-data.js";
import { MARKS, getMarks, markOn, storageProblem } from "./saved-marks.js";
import { currentRequirements, view } from "./view.js";

const VERDICTS = {
  [PROGRESS.met]: "<b>Prerequisites met</b> by the courses you’ve marked.",
  [PROGRESS.checkYourself]: "<b>Review prereqs.</b> There’s a condition here to check yourself.",
  [PROGRESS.notYet]: "<b>Prerequisites</b> still to complete.",
};

const writeSection = (heading, content) =>
  `<h3 class="side-panel__heading">${heading}</h3>${content}`;

const writeTerms = (terms) =>
  terms
    ? [...terms].map((term) => (term === "S" ? "Summer" : `Term ${term}`)).join(", ")
    : "No 2027 term listed";

function writeOtherCondition(words) {
  const units = readUnits(words);
  return `<div class="condition">${units ? unitsIcon(units) : ICONS.condition}<span>${escapeHtml(words)}</span></div>`;
}

function writeCondition(expression) {
  if (typeof expression === "string") return `<div>${writeCourse(expression)}</div>`;
  if (expression.condition) return writeOtherCondition(expression.condition);
  const parts = partsOf(expression).map((part) =>
    typeof part === "string" ? writeCourse(part) : writeCondition(part),
  );
  const [kind, title] = expression.any
    ? [" condition-group--any", "↔ Any one of these"]
    : ["", "All of these"];
  return `<div class="condition-group${kind}"><b class="condition-group__title">${title}</b>${parts.join("")}</div>`;
}

const writeConditions = (heading, parts) =>
  parts.length ? writeSection(heading, parts.map(writeCondition).join("")) : "";

function writeMarkButtons(code) {
  const choices = [["", "Not started", ICONS.toDo]].concat(
    Object.entries(MARKS).map(([mark, name]) => [mark, name, ICONS[mark]]),
  );
  const buttons = choices.map(([mark, name, icon]) => {
    const isOn = (markOn(code) || "") === mark;
    return `<button class="mark-buttons__button" data-mark="${mark}" aria-pressed="${isOn}">${icon}${name}</button>`;
  });
  return `<div id="mark-buttons" class="mark-buttons" role="group" aria-label="Where you’re up to">${buttons.join("")}</div>`;
}

function writeVerdict({ prerequisites, corequisites }) {
  if (!prerequisites && !corequisites) return "No prerequisites.";
  const marks = getMarks();
  return VERDICTS[
    Math.min(progressTowards(prerequisites, marks), progressTowards(corequisites, marks))
  ];
}

// A stand-in is for one course only. The majors can ask for another of the same kind.
function writeStandIn(code) {
  const { sources, standIns } = currentRequirements();
  const compulsory = listCompulsory(sources);
  return standIns
    .filter(({ others, needsAll }) => !needsAll && others.includes(code))
    .filter(() => !compulsory.includes(code))
    .map(({ course, others }) => [course, others.filter((other) => compulsory.includes(other))])
    .filter(([, taken]) => taken.length)
    .map(
      ([course, taken]) =>
        `<p class="side-panel__note">You already have to take ${taken.join(" and ")}, which counts in place of ${course} too.</p>`,
    )
    .join("");
}

function writeSummary(code, { title, terms, units }) {
  const tags = currentRequirements().tags.get(code) ?? [];
  const problem = storageProblem();
  return `<h2 class="side-panel__title side-panel__title--code">${code}</h2>
<p><b>${escapeHtml(title)}</b></p>
<p class="side-panel__note">${writeTerms(terms)}${units === undefined ? "" : `, ${units} UOC`}</p>
${tags.length ? `<p class="side-panel__note">${tags.map(({ text }) => `${escapeHtml(text)}.`).join(" ")}</p>` : ""}
${writeStandIn(code)}
${writeMarkButtons(code)}
${problem ? `<p class="side-panel__note">${problem}</p>` : ""}`;
}

function writeFollowers(code) {
  const followers = [...(catalogue.followersOf[code] || [])].sort();
  const count = followers.length;
  return writeSection(
    `Counts towards entry to ${count} course${count === 1 ? "" : "s"}`,
    count
      ? followers.map(writeCourse).join("")
      : '<p class="side-panel__note">None on this chart.</p>',
  );
}

const writeActions = (code) => `<div class="side-panel__actions">
${view.chain === code ? "" : '<button id="show-chain">Show only this chain</button>'}
<button id="clear-selection">Clear selection</button>
</div>
<p><a class="side-panel__link" href="${handbookAddress(code)}" target="_blank" rel="noopener">Open ${code} in the Handbook</a></p>`;

export function writeCourseDetails(code) {
  const course = catalogue.courses[code];
  const { cannotEnrol, wording } = course;
  const { widenCondition } = currentRequirements();
  const prerequisites = widenCondition(course.prerequisites);
  const corequisites = widenCondition(course.corequisites);
  // Split the way myPlan does: courses under "Prerequisites", the rest under "Additional".
  const needed = requiredParts(prerequisites);
  const hasOtherWaysIn =
    catalogue.isOpenWithCoursesAlone(code) &&
    (mentionsMore(prerequisites) || mentionsMore(corequisites));

  return [
    writeSummary(code, course),
    `<p class="side-panel__notice">${writeVerdict({ prerequisites, corequisites })}</p>`,
    writeConditions(
      "Prerequisites",
      needed.filter((part) => !part.condition),
    ),
    writeConditions(
      "Additional prerequisites",
      needed.filter((part) => part.condition),
    ),
    writeConditions("Before or in the same term", corequisites ? [corequisites] : []),
    hasOtherWaysIn
      ? '<p class="side-panel__note">One of the course-only routes is enough. The conditions with a red icon are other ways in.</p>'
      : "",
    needsAsking(prerequisites) || needsAsking(corequisites)
      ? '<p class="side-panel__note">“Ask UNSW” marks a course that your degree counts in place of another one here. This course’s own page doesn’t list it, so check that it lets you in.</p>'
      : "",
    cannotEnrol ? writeSection("Who can’t enrol", writeOtherCondition(cannotEnrol)) : "",
    wording
      ? writeSection(
          "Handbook wording",
          `<blockquote class="side-panel__quote">${escapeHtml(wording)}</blockquote>`,
        )
      : "",
    writeFollowers(code),
    writeActions(code),
  ].join("");
}
