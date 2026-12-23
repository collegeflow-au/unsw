// The row under the title, where majors are chosen. Each half of the degree has the majors chosen in
// it, each with a small x, then a search box for as long as another one can be added. Its minors come
// next, in the same way.
import { findMajors } from "../logic/degree-search.js";
import { KINDS, kindOf } from "../logic/major-choice.js";
import { describeFit, sortByFit } from "./minor-fits.js";
import { byId, escapeHtml } from "./dom.js";
import { degreeData } from "./page-data.js";
import { setUpSearchBox } from "./search-box.js";
import { chosenDegree, view } from "./view.js";

const LINE_HEIGHT = 32; // for mice that report scrolling in lines
const SCREEN_EDGE = 8; // how close to the side of the screen a list may come

const addable = (program, kind, query = "") =>
  findMajors(degreeData, { degree: view.degree, program, chosen: view.majors, kind }, query);

const choicesOf = (program, kind) =>
  chosenDegree().choices.filter((choice) => choice.program === program && kindOf(choice) === kind);

function writeChosen(code) {
  const title = escapeHtml(degreeData.majors[code].title);
  return `<span class="chosen"><span class="chosen__name">${title}</span><button class="chosen__clear" data-major="${code}" aria-label="Remove ${title}">×</button></span>`;
}

function writeSearch(program, label, hasChosen, kind) {
  const article = kind === KINDS.honours ? "an" : "a";
  const prompt = hasChosen ? `Add another ${kind}` : `Choose ${article} ${kind}`;
  return `<div class="search major-row__search"><input class="search__input" type="search" autocomplete="off" data-program="${program}" data-kind="${kind}" placeholder="${prompt}" aria-label="${label} ${prompt.toLowerCase()}" /><div class="search__results major-row__results"></div></div>`;
}

function writeProgramMajors(program, kind) {
  const offered = choicesOf(program, kind).flatMap(({ majors }) => majors);
  if (!offered.length) return "";
  const chosen = view.majors.filter((code) => offered.includes(code));
  // "Commerce majors" rather than "Commerce (Co-op) (Honours) majors".
  const title = degreeData.programs[program].title.replace(/ \(.*/, "");
  const label = kind === KINDS.honours ? "Honours year:" : `${title} ${kind}s:`;
  const canAdd = addable(program, kind).length > 0;
  // Such as the minors of a science degree that has two majors.
  if (!canAdd && !chosen.length) return "";
  const search = canAdd ? writeSearch(program, label, chosen.length > 0, kind) : "";
  return `<span class="major-row__label">${label}</span>${chosen.map(writeChosen).join("")}${search}`;
}

const writeResult = ({ code, title, units, fit }) =>
  `<button class="search__result" data-choice="${code}"><b>${escapeHtml(title)}</b><span class="search__detail">${code}, ${units} UOC</span>${fit ? `<span class="search__detail">${describeFit(fit)}</span>` : ""}</button>`;

function writeResults(program, kind, query) {
  const lists = addable(program, kind, query);
  if (!lists.length) return `<p class="search__nothing">No ${kind} matches.</p>`;
  const hasSeveralLists = choicesOf(program, kind).length > 1;
  return lists
    .map(({ name, caution, majors }) => {
      const words = caution ? `${name} (ask UNSW first)` : name;
      const heading = `<p class="search__heading">${escapeHtml(words)}</p>`;
      const sorted = kind === KINDS.minor ? sortByFit(majors) : majors;
      return (hasSeveralLists || caution ? heading : "") + sorted.map(writeResult).join("");
    })
    .join("");
}

// The row scrolls sideways, which would cut off a list hanging from it. So the lists float over the
// page instead, and are put under their search box here.
function placeResults() {
  for (const results of byId("major-row").querySelectorAll(".search__results")) {
    if (!results.childElementCount) continue;
    const { left, bottom } = results.parentElement.getBoundingClientRect();
    const furthest = innerWidth - results.offsetWidth - SCREEN_EDGE;
    results.style.left = `${Math.max(SCREEN_EDGE, Math.min(left, furthest))}px`;
    results.style.top = `${bottom}px`;
  }
}

let onToggle = () => {}; // set up below: adds a major, or takes it off

export function renderMajors() {
  const row = byId("major-row");
  row.innerHTML = (chosenDegree()?.programs ?? [])
    .flatMap((program) => Object.values(KINDS).map((kind) => writeProgramMajors(program, kind)))
    .join("");
  row.hidden = !row.innerHTML;
  for (const input of row.querySelectorAll("input"))
    setUpSearchBox({
      input,
      results: input.nextElementSibling,
      writeResults: (query) => writeResults(input.dataset.program, input.dataset.kind, query),
      onChoose: addMajor,
      onOpen: placeResults,
      opensEmpty: true,
    });
}

// Writing the row again loses the keyboard's place in it, so these put it back.
function addMajor(code) {
  onToggle(code);
  byId("major-row").querySelector(`[data-major="${code}"]`)?.focus();
}

function removeMajor(code) {
  const choice = chosenDegree().choices.find(({ majors }) => majors.includes(code));
  const { program } = choice;
  const kind = kindOf(choice);
  onToggle(code);
  byId("major-row").querySelector(`[data-program="${program}"][data-kind="${kind}"]`)?.focus();
}

// The row has no scrollbar, so an ordinary mouse wheel moves it sideways.
function scrollWithWheel(event) {
  const row = byId("major-row");
  const fits = row.scrollWidth <= row.clientWidth;
  const isSideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  const isOnList = event.target.closest(".search__results");
  if (event.ctrlKey || fits || isSideways || isOnList) return;
  event.preventDefault();
  row.scrollLeft += event.deltaMode ? event.deltaY * LINE_HEIGHT : event.deltaY;
}

// `toggle` adds a major, or takes off one that is chosen.
export function setUpMajorRow(toggle) {
  onToggle = toggle;
  const row = byId("major-row");
  row.addEventListener("click", ({ target }) => {
    if (target.dataset.major) removeMajor(target.dataset.major);
  });
  row.addEventListener("wheel", scrollWithWheel, { passive: false });
  row.addEventListener("scroll", placeResults);
  addEventListener("resize", placeResults);
}
