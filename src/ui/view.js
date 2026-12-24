// What the visitor is looking at. Everything on the page is drawn from this and the saved marks.
import { NOTHING_CHOSEN, collectRequirements } from "../logic/requirements.js";
import { KINDS, addHonoursYear, keepAllowedMajors, kindOf } from "../logic/major-choice.js";
import { degreeData } from "./page-data.js";
import { getMarks, saveView, savedView } from "./saved-marks.js";

export const view = {
  degree: null, // the code of the chosen degree
  majors: [], // the codes of the chosen majors
  showsConnected: false, // every course the listed ones build on
  selected: null, // the course whose details are open
  chain: null, // the course whose chain is shown on its own, if any
  showsHonours: false,
  showsPlanned: false, // fades every course without a mark
  hidesPanel: false, // the side panel, on a screen wide enough to have it beside the chart
};

// What a visitor sets with a button, and finds again when they come back. "Copy my plan" takes these
// along. It leaves hidesPanel out, because that suits a screen and not a plan.
const SETTINGS = ["showsConnected", "showsHonours", "showsPlanned"];

let requirements = NOTHING_CHOSEN;

// What the chosen degree and majors ask for: see logic/requirements.js.
export const currentRequirements = () => requirements;

// Changes the degree or the majors. They change only through here, so that the requirements always
// match them.
export function changeChoice(changes) {
  Object.assign(view, changes);
  requirements = collectRequirements(degreeData, { ...view, marked: Object.keys(getMarks()) });
}

export const titleOf = (major) => degreeData.majors[major].title;

export const currentSettings = () => Object.fromEntries(SETTINGS.map((name) => [name, view[name]]));

export const rememberView = () =>
  saveView({
    degree: view.degree,
    majors: view.majors,
    ...currentSettings(),
    hidesPanel: view.hidesPanel,
  });

// The degree and majors of a saved view or of a link, without any that the data doesn't have or that
// can't be chosen together.
export function keepKnownChoice({ degree: code, majors }) {
  const degree = degreeData.degrees[code];
  if (!degree) return { degree: null, majors: [] };
  const wanted = Array.isArray(majors) ? majors : [];
  return {
    degree: code,
    majors: addHonoursYear(degree, keepAllowedMajors(degree, wanted), titleOf),
  };
}

// Goes back to the degree, majors and settings of the last visit, leaving out anything that the
// data no longer has.
export function restoreView() {
  const saved = savedView();
  for (const name of [...SETTINGS, "hidesPanel"])
    if (typeof saved[name] === "boolean") view[name] = saved[name];
  changeChoice(keepKnownChoice(saved));
}

const isHonours = (code) =>
  chosenDegree()?.choices.some(
    (choice) => kindOf(choice) === KINDS.honours && choice.majors.includes(code),
  );

// A name for the chart that this view draws. The kind of honours year isn't part of it, so that
// boxes moved before there was a choice of them stay where they were put. Boxes moved on one chart stay put on the others.
export function nameChart() {
  const { degree, majors, chain } = view;
  const showsHonours = view.showsHonours && (chain || requirements.honours.length);
  const parts = chain
    ? ["chain", chain]
    : [degree, ...majors.filter((code) => !isHonours(code)), view.showsConnected && "connected"];
  return [...parts, showsHonours && "honours"].filter(Boolean).join(" ");
}

export const chosenDegree = () => degreeData.degrees[view.degree];

// Only a chain shows all its dotted arrows: there are few enough of them to follow.
export const showsAlternatives = () => Boolean(view.chain);
