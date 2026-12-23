// The degree in the side panel: your progress, UNSW's rules for the combination, and what each part
// asks for. The parts fold inside each other the way the Handbook's "Program Structure" does.
import { isMinor, unmetChoices } from "../logic/major-choice.js";
import { fitMajors } from "../logic/major-fit.js";
import { writeCourseRow } from "./course-chip.js";
import { escapeHtml } from "./dom.js";
import { writeFoldAttributes } from "./fold.js";
import { writeMinorFit, writeMinorsThatFit } from "./minor-details.js";
import { catalogue, degreeData } from "./page-data.js";
import { writeProgress } from "./progress.js";
import { chosenDegree, currentRequirements, view } from "./view.js";

const writeNote = (words) => `<p class="side-panel__note">${escapeHtml(words)}</p>`;

function writePart({ name, title, units, content, startsOpen }) {
  const credit = units && units !== "0" ? `<span class="structure__units">${units} UOC</span>` : "";
  return `<details class="structure__part" ${writeFoldAttributes(name, startsOpen)}>
<summary class="structure__title"><span class="structure__name">${escapeHtml(title)}</span>${credit}</summary>
<div class="structure__content">${content}</div>
</details>`;
}

// How many of a list's courses to take, in the words the Handbook uses.
function describeAmount({ kind, units, codes }) {
  if (kind === "core") return codes.length > 1 ? "Take all of these courses." : "Take this course.";
  if (!units) return "Choose from these courses.";
  const amount = units.replace(/^(\d+) or more$/, "at least $1");
  return `Take ${amount} UOC of these courses.`;
}

const writeGroup = (code, group) =>
  writePart({
    name: `${code} ${group.name} ${group.codes[0]}`,
    title: group.name,
    units: group.units,
    content: `${writeNote([describeAmount(group), group.words].filter(Boolean).join(" "))}<div class="structure__courses">${group.codes.map(writeCourseRow).join("")}</div>`,
  });

const writeContents = ({ code, groups, notes }, majors = []) =>
  [
    ...groups.map((group) => writeGroup(code, group)),
    ...majors.map(writeMajor),
    ...notes.map(writeNote),
  ].join("");

const writeMajor = (major) =>
  writePart({
    name: major.code,
    title: `${major.title} ${major.kind}`,
    units: major.units,
    content: `${writeContents(major)}`,
  });

// One half of a double degree, or what the Handbook calls a single one's "disciplinary component",
// with its majors inside it.
function writeProgram(program, sources, title) {
  const majors = sources.filter((source) => source.program === program.code);
  return writePart({
    name: program.code,
    title,
    units: program.units,
    content: writeContents(program, majors),
    startsOpen: true,
  });
}

function writeStructure(degree, sources) {
  const programs = sources.filter(({ isMajor }) => !isMajor);
  const isDouble = programs.length > 1;
  const heading = isDouble ? "Double degree structure" : "Program structure";
  const parts = programs.map((program) =>
    writeProgram(
      program,
      sources,
      isDouble ? `${program.code} ${program.title}` : "Disciplinary component",
    ),
  );
  const otherUnits = degree.units - programs.reduce((sum, { units }) => sum + Number(units), 0);
  const others = `The other ${otherUnits} UOC are general education, free electives or both.`;
  return `<h3 class="side-panel__heading">${heading}</h3><div class="structure">${parts.join("")}</div>${otherUnits ? writeNote(others) : ""}`;
}

function writeUnmet(degree) {
  const names = unmetChoices(degree, view.majors).map(({ name, orSecondFrom }) =>
    orSecondFrom ? `${name} (or a second from ${orSecondFrom})` : name,
  );
  return names.length
    ? `<p class="side-panel__notice">This degree needs at least one from: ${escapeHtml(names.join(", "))}. Choose it at the top.</p>`
    : "";
}

// UNSW leaves it to the student to see whether two majors fit, so this says when they don't.
function writeMajorsFit() {
  const { degree, majors } = view;
  const { over, clashes } = fitMajors(degreeData, { degree, majors, courses: catalogue.courses });
  const words = [
    over &&
      `The degree and majors you’ve chosen come to about ${over} UOC more than the degree’s own. Ask UNSW whether you can take them together.`,
    clashes.length &&
      `UNSW gives no credit for both of these: ${clashes.join("; ")}. Ask UNSW which one to take.`,
  ].filter(Boolean);
  return words.map((text) => `<p class="side-panel__notice">${escapeHtml(text)}</p>`).join("");
}

const LONG_NOTE = 200; // letters, about five lines of the side panel

// The Handbook's own long rules start with a name, such as "General Education: ...". They fold away
// under it, so that they don't bury the short ones.
function writeCombinationNotes(notes) {
  if (!notes.length) return "";
  const items = [];
  const folds = [];
  for (const words of notes) {
    const [, title, text] = words.match(/^([^:.]{3,80}): (.+)$/s) ?? [];
    if (title && words.length > LONG_NOTE)
      folds.push(writePart({ name: `rule ${title}`, title, content: writeNote(text) }));
    else items.push(`<li>${escapeHtml(words)}</li>`);
  }
  const list = items.length ? `<ul class="combination-rules">${items.join("")}</ul>` : "";
  const more = folds.length ? `<div class="structure">${folds.join("")}</div>` : "";
  return `<h3 class="side-panel__heading">Rules for this combination</h3>${list}${more}`;
}

export function writeDegreeDetails() {
  const degree = chosenDegree();
  if (!degree) return "";
  const { sources, notes } = currentRequirements();
  return `<h2 class="side-panel__title">${escapeHtml(degree.title)}</h2>
<p>Program ${view.degree}, ${degree.units} UOC, by the 2027 Handbook.</p>
${writeProgress()}
${writeUnmet(degree)}
${writeMajorsFit()}
${writeCombinationNotes(notes)}
${view.majors.filter(isMinor).map(writeMinorFit).join("")}
${writeMinorsThatFit()}
${writeStructure(degree, sources)}
<hr class="side-panel__divider">`;
}
