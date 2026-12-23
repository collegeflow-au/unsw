// The lines for courses.txt and conditions.txt, from the course pages.
import { readCondition, readHandbookWording } from "../../src/logic/conditions.js";
import { readWording } from "./wording/reading.mjs";

const NORMAL_UNITS = 6;

// "code|title|terms|wording|UOC if not 6|school|other calendars|UOC over all its terms"
const writeCourse = ({ code, title, terms, wording, units, school, otherTerms, totalUnits }) =>
  [
    code,
    title,
    terms,
    wording,
    units === NORMAL_UNITS ? "" : units,
    school,
    otherTerms.join(", "),
    totalUnits ?? "",
  ]
    .join("|")
    .replace(/\|{1,2}$/, "");

// Whether the build would read the wording this way by itself.
function isReadAlike(wording, notation) {
  try {
    const built = readHandbookWording(wording);
    return (
      built !== null &&
      JSON.stringify(readCondition(built)) === JSON.stringify(readCondition(notation))
    );
  } catch {
    return false;
  }
}

// What a course asks for, in our notation. A person's reading wins. Wording that neither the
// scripts nor a person could settle stays as one condition in the Handbook's own words.
function readCourse(course, { readings, library, flag }) {
  const reading = readings.conditions.get(course.wording);
  if (reading !== undefined) return reading;
  const { notation, trust, why } = readWording(course.lines, library);
  if (trust !== "unread") return notation;
  flag(course, "condition", `${why.join("; ")} // ${course.wording} // ${notation}`);
  return `"${course.wording.replace(/"/g, "'")}"`;
}

// Gives { courses, conditions }: lines for each. Conditions that the build reads the same way from
// the wording itself need no line of their own.
export function writeCourseFiles(courses, context) {
  const conditions = [];
  for (const course of courses.filter(({ wording }) => wording)) {
    const notation = readCourse(course, context);
    readCondition(notation);
    if (!isReadAlike(course.wording, notation)) conditions.push(`${course.code}=${notation}`);
  }
  return { courses: courses.map(writeCourse), conditions };
}
