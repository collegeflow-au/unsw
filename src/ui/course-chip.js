// A course named in the side panel: a button that opens it, with its icon. It is a small chip among
// words, or a row of its own in a degree's lists.
import { isDiplomaCourse } from "../logic/catalogue.js";
import { UNITS_PER_COURSE } from "../logic/combination-rules.js";
import { codeOf, markOf } from "../logic/expressions.js";
import { escapeHtml } from "./dom.js";
import { ICONS, iconFor } from "./icons.js";
import { catalogue } from "./page-data.js";
import { markOn } from "./saved-marks.js";

const MARK_NEEDED = {
  CR: "Credit, 65 or more",
  DN: "Distinction, 75 or more",
  ask: "ask UNSW", // see stand-ins.js
};

function explainUnlisted(code) {
  if (isDiplomaCourse(code)) return "UNSW Diploma students only";
  return code.startsWith("JURD") ? "postgraduate law course" : "not in the 2027 list";
}

// A course as a button that opens it, or as plain text when it isn't on the chart.
export function writeCourse(course) {
  const code = codeOf(course);
  const mark = markOf(course);
  const name = code + (mark ? ` (${MARK_NEEDED[mark]})` : "");
  const listed = catalogue.courses[code];
  if (!listed)
    return `<span class="course-chip course-chip--unlisted">${name}, ${explainUnlisted(code)}</span>`;
  const icon = mark && !markOn(code) ? ICONS.condition : iconFor(code);
  return `<button class="course-chip" data-course="${code}" title="${escapeHtml(listed.title)}">${icon}<span>${name}</span></button>`;
}

export function writeCourseRow(code) {
  const { title, units } = catalogue.courses[code];
  const credit = `<span class="course-row__units">${units ?? UNITS_PER_COURSE} UOC</span>`;
  return `<button class="course-row" data-course="${code}">${iconFor(code)}<span><b class="course-row__code">${code}</b> ${escapeHtml(title)}</span>${credit}</button>`;
}
