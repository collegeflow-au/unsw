// Minors in the side panel: how a chosen one fits the degree, and the ones that could be added.
import { UNITS_PER_COURSE } from "../logic/combination-rules.js";
import { findMajors } from "../logic/degree-search.js";
import { KINDS } from "../logic/major-choice.js";
import { COUNTS } from "../logic/minor-fit.js";
import { nameFaculty } from "../logic/faculties.js";
import { writeCourse } from "./course-chip.js";
import { escapeHtml } from "./dom.js";
import { writeFoldAttributes } from "./fold.js";
import { OPTION_MARKS } from "./minor-box.js";
import { describeFit, fitOf, isOverDegree, sortByFit, writeCount } from "./minor-fits.js";
import { degreeData } from "./page-data.js";
import { chosenDegree, view } from "./view.js";

const writeHeading = (words) => `<p class="minor-fit__heading">${words}</p>`;
const writeNotice = (words) => `<p class="side-panel__notice">${words}</p>`;
const writeSmallPrint = (words) => `<p class="side-panel__note">${words}</p>`;

const listNames = (names) =>
  names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];

const writeFold = (name, title, content) =>
  `<details class="structure__part" ${writeFoldAttributes(name)}><summary class="structure__title"><span class="structure__name">${escapeHtml(title)}</span></summary><div class="structure__content">${content}</div></details>`;

const writeChips = (heading, codes) =>
  codes.length ? `${writeHeading(heading)}<div>${codes.map(writeCourse).join("")}</div>` : "";

// The part of the degree that a course would fill, such as "BEc: Economics electives".
function nameUse({ source, group }) {
  if (!source.isMajor) return `${source.name}: ${group.name}`;
  return `${source.title} ${source.kind}`;
}

function writeChoices(picks) {
  if (!picks.length) return "";
  const lines = picks.map(({ code, place }) => {
    const uses = [...new Set(place.course.uses.map(nameUse))];
    return `<div>${writeCourse(code)} <span class="side-panel__note">for ${escapeHtml(listNames(uses))}</span></div>`;
  });
  return `${writeHeading("Can count twice, if you pick it for your degree too")}${lines.join("")}`;
}

// What is left to add: the compulsory courses by name, and how many from each list.
function writeAdded({ added, picks, countsOf, minor, isHeldBack }) {
  if (!added.length) return "";
  const isCore = ({ kind }) => kind === "core";
  const isCounted = (code) =>
    picks.some((pick) => pick.code === code && pick.place.counts === COUNTS.already);
  const folds = minor.groups
    .filter((group) => !isCore(group) && added.some((pick) => pick.group === group))
    .map((group) => {
      const count = added.filter((pick) => pick.group === group).length;
      const others = group.codes.filter(
        (code) => countsOf(code) === COUNTS.extra || (isHeldBack && !isCounted(code)),
      );
      const codes = others.length ? others : group.codes;
      return writeFold(
        `add ${minor.code} ${group.name} ${group.codes[0]}`,
        `${count} from ${codes.length}: ${group.name}`,
        codes.map(writeCourse).join(""),
      );
    });
  const compulsory = added.filter(({ group }) => isCore(group)).map(({ code }) => code);
  const chips = compulsory.map(writeCourse).join("");
  return `${writeHeading("Still to add")}${chips && `<div>${chips}</div>`}${folds.join("")}`;
}

// Some of the room is only for courses of one faculty.
const describeHalves = ({ halves }) =>
  halves
    .filter(({ units }) => units)
    .map(({ program, units }) => `, ${units} of them for ${nameFaculty(program)} courses`)
    .join("");

function describeRoom({ room, over, added }) {
  const total = chosenDegree().units;
  const wanted = added.length * UNITS_PER_COURSE;
  if (room.free < 0)
    return `By this page’s count, your other choices already come to about ${-room.free} UOC over ${total}. With this minor it would be about ${over} UOC over.`;
  if (!added.length) return "It needs no elective room beyond your degree.";
  if (over)
    return `It needs ${wanted} UOC, and your degree has room for less, so you would finish about ${over} UOC over ${total}.`;
  const left = room.halves.reduce((sum, { units }) => sum + units, room.free);
  const besides = room.generalEducation ? " besides general education" : "";
  return `It needs ${wanted} UOC. Your degree and other choices leave ${left} UOC of electives${besides}${describeHalves(room)}, so it fits.`;
}

function listWarnings({ clashes, unreachable, isHeldBack, levelOne }) {
  const { units, most, isOver, isTight } = levelOne ?? {};
  return [
    isOver &&
      `It would bring you to about ${units} UOC of Level 1 courses, and this degree allows ${most}. Pick courses at higher levels where there is a choice, and ask UNSW.`,
    isTight &&
      `It would bring you to about ${units} UOC of Level 1 courses before general education, which usually counts as Level 1 too. This degree allows ${most}.`,
    ...clashes.map((pair) => `UNSW doesn’t give credit for both ${pair}. Ask which one to take.`),
    unreachable.length &&
      `Check the prerequisites of ${listNames(unreachable)}: this degree and minor don’t cover them all.`,
    isHeldBack &&
      "UNSW’s rules ask a second minor for 18 UOC that no other major or minor of yours uses, so fewer courses can count twice here.",
  ].filter(Boolean);
}

const HOW_TO_CHOOSE = `Click a course in a minor’s box to put it on the chart as planned, and again to take it off. In the box: ${OPTION_MARKS.already} already in your degree, ${OPTION_MARKS.choice} can count for both, ${OPTION_MARKS.extra} extra, ${OPTION_MARKS.clash} gives no credit alongside a course you need or have marked.`;

export function writeMinorFit(minor) {
  const fit = fitOf(minor);
  const { title } = fit.minor;
  const { caution } = chosenDegree().choices.find(({ majors }) => majors.includes(minor));
  const picksThat = (counts) => fit.picks.filter(({ place }) => place.counts === counts);
  const count = fit.added.length;
  const headline = count ? `Adds at least ${writeCount(count)}.` : "Adds no extra courses.";
  return `<div class="minor-fit"><h3 class="side-panel__heading">${escapeHtml(title)} minor</h3>
${caution ? writeNotice(escapeHtml(caution)) : ""}
${writeNotice(`<b>${headline}</b> ${describeRoom(fit)}`)}
${listWarnings(fit).map(writeNotice).join("")}
${writeChips(
  "Already counts, because your degree or major needs it",
  picksThat(COUNTS.already).map(({ code }) => code),
)}
${writeChoices(picksThat(COUNTS.choice))}
${writeAdded(fit)}
${writeSmallPrint(HOW_TO_CHOOSE)}</div>`;
}

const writeOption = ({ code, title, fit }) =>
  `<button class="search__result" data-add-minor="${code}"><b>${escapeHtml(title)}</b><span class="search__detail">${describeFit(fit)}</span></button>`;

function writeOptions({ name, caution, majors }, hasSeveralLists) {
  const sorted = sortByFit(majors);
  const parts = [
    ["Fit in your degree", sorted.filter(({ fit }) => !isOverDegree(fit))],
    ["Would take you over a limit", sorted.filter(({ fit }) => isOverDegree(fit))],
  ];
  const folds = parts
    .filter(([, minors]) => minors.length)
    .map(([words, minors]) =>
      writeFold(
        `${name}: ${words}`,
        `${words} (${minors.length})`,
        minors.map(writeOption).join(""),
      ),
    );
  return `${hasSeveralLists ? writeHeading(escapeHtml(name)) : ""}${caution ? writeNotice(escapeHtml(caution)) : ""}${folds.join("")}`;
}

// Every minor that can still be added, the least extra study first.
export function writeMinorsThatFit() {
  const { degree, majors: chosen } = view;
  const lists = chosenDegree().programs.flatMap((program) =>
    findMajors(degreeData, { degree, program, chosen, kind: KINDS.minor }, ""),
  );
  if (!lists.length) return "";
  const intro =
    "Least extra study first. Courses that count for both your degree and the minor are counted once. This is the page’s own working from the Handbook, so confirm it with UNSW.";
  return `<h3 class="side-panel__heading">Minors you could add</h3>${writeSmallPrint(intro)}${lists.map((list) => writeOptions(list, lists.length > 1)).join("")}`;
}
