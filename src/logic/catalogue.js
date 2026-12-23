// The course data, with the links between courses worked out in both directions.
import { codesIn, needsOnlyCourses } from "./expressions.js";

// Diploma courses (DPST, DPBS) are for UNSW Diploma students only, so they never get a box.
export const isDiplomaCourse = (code) => code.startsWith("DP");

// The box that holds a minor's choices is placed among the courses of its level, so it has a code
// like theirs, such as PICK3001.
const CHOICE_BOX = "PICK";
export const isChoiceBox = (id) => id.startsWith(CHOICE_BOX);
export const nameChoiceBox = (level, number) =>
  `${CHOICE_BOX}${level}${String(number).padStart(3, "0")}`;

export function createCatalogue({ courses, alsoOffered }) {
  const canBeDrawn = (code) =>
    isChoiceBox(code) || code in courses || (alsoOffered.includes(code) && !isDiplomaCourse(code));

  const prerequisitesOf = {};
  const followersOf = {};
  for (const [code, { prerequisites, corequisites }] of Object.entries(courses)) {
    const needed = new Set([...codesIn(prerequisites), ...codesIn(corequisites)]);
    prerequisitesOf[code] = [...needed].filter(canBeDrawn);
    for (const earlier of prerequisitesOf[code]) (followersOf[earlier] ??= []).push(code);
  }

  // Every course reached by following the links again and again, leaving out the start.
  function traceFrom(start, links) {
    const reached = new Set();
    const waiting = [start];
    while (waiting.length)
      for (const next of links[waiting.pop()] || [])
        if (!reached.has(next)) {
          reached.add(next);
          waiting.push(next);
        }
    reached.delete(start);
    return reached;
  }

  return {
    courses,
    canBeDrawn,
    followersOf,
    traceBack: (code) => traceFrom(code, prerequisitesOf),
    traceForward: (code) => traceFrom(code, followersOf),
    // Do courses alone get you into it, with no mark or other condition?
    isOpenWithCoursesAlone: (code) =>
      needsOnlyCourses(courses[code].prerequisites) && needsOnlyCourses(courses[code].corequisites),
  };
}
