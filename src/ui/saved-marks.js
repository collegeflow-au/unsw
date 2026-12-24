// What the page remembers for a visitor: the courses they marked, the degree, majors and settings
// they chose, the boxes they moved, and the look. This is the only file that reads or writes
// anything saved, all of which stays in their own browser. To keep it somewhere else, change this
// file alone.
import { catalogue } from "./page-data.js";

// Renaming this, or changing what is saved under it, loses every visitor's marks.
const STORAGE_NAME = "prereq-marks";
// Each kept apart from the marks, so that nothing done to one can harm the other.
const VIEW_STORAGE_NAME = "prereq-view";
const MOVES_STORAGE_NAME = "prereq-moves";
const LOOK_STORAGE_NAME = "prereq-look";
const LOOKS = ["light", "dark"];

export const MARKS = { done: "Completed", now: "Taking now", plan: "Planned" };

const marks = {}; // { ECON1101: "done" }
let isBlocked = false;

export const getMarks = () => marks;
export const markOn = (code) => marks[code];

export const storageProblem = () =>
  isBlocked
    ? "Your browser is blocking storage, so your marks and settings last only until you reload."
    : "";

// Gives null when nothing is saved under the name, storage is blocked, or it can't be read.
function readSaved(name) {
  try {
    const saved = JSON.parse(localStorage.getItem(name));
    return typeof saved === "object" && !Array.isArray(saved) ? saved : null;
  } catch {
    return null;
  }
}

function writeSaved(name, value) {
  try {
    localStorage.setItem(name, JSON.stringify(value));
    isBlocked = false;
  } catch {
    isBlocked = true;
  }
}

export function loadMarks() {
  for (const [code, mark] of Object.entries(readSaved(STORAGE_NAME) ?? {}))
    if (catalogue.courses[code] && MARKS[mark]) marks[code] = mark;
}

function setMark(all, code, mark) {
  if (mark) all[code] = mark;
  else delete all[code];
}

// An empty mark takes it off. Only this one mark changes in what is saved, because the page may be
// open in another tab that has saved others since.
export function saveMark(code, mark) {
  setMark(marks, code, mark);
  const saved = readSaved(STORAGE_NAME) ?? { ...marks };
  setMark(saved, code, mark);
  writeSaved(STORAGE_NAME, saved);
}

// Puts other marks in the place of all of these.
export function replaceMarks(replacement) {
  for (const code of Object.keys(marks)) delete marks[code];
  Object.assign(marks, replacement);
  writeSaved(STORAGE_NAME, marks);
}

// The view is { degree, majors, showsConnected, ... }: see view.js, which checks what comes back.
export const savedView = () => readSaved(VIEW_STORAGE_NAME) ?? {};
export const saveView = (chosen) => writeSaved(VIEW_STORAGE_NAME, chosen);

const isMove = (move) =>
  Array.isArray(move) && move.length === 2 && move.every((distance) => Number.isFinite(distance));

// The boxes moved on one chart: { ECON1101: [across, down] }. Every chart has its own.
export function savedMoves(chartName) {
  const moves = readSaved(MOVES_STORAGE_NAME)?.[chartName] ?? {};
  return Object.fromEntries(Object.entries(moves).filter(([, move]) => isMove(move)));
}

export function saveMoves(chartName, moves) {
  const saved = readSaved(MOVES_STORAGE_NAME) ?? {};
  if (Object.keys(moves).length) saved[chartName] = moves;
  else delete saved[chartName];
  writeSaved(MOVES_STORAGE_NAME, saved);
}

let look = null; // null until the visitor chooses one

export const savedLook = () => look;

export function loadLook() {
  try {
    const saved = localStorage.getItem(LOOK_STORAGE_NAME);
    if (LOOKS.includes(saved)) look = saved;
  } catch {
    // Storage is blocked: follow the device.
  }
}

export function saveLook(chosen) {
  look = chosen;
  try {
    localStorage.setItem(LOOK_STORAGE_NAME, chosen);
  } catch {
    // Storage is blocked: the choice lasts until the page is reloaded.
  }
}
