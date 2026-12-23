// Reads the text files in src/ into the data that the page holds: the courses, the degrees, and the
// links between them. The build and the tests use it. What src/courses/ and src/degrees/ don't have
// comes from src/faculties/, which holds the whole Handbook: see faculty-degrees.mjs.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { readCondition, readHandbookWording } from "../src/logic/conditions.js";
import { findUnknownCodes, readDegreeFiles } from "../src/logic/degree-files.js";
import { codesIn } from "../src/logic/expressions.js";
import { writeFacultyDegrees } from "./faculty-degrees.mjs";

const SOURCE = new URL("../src/", import.meta.url);

const read = (path) => readFileSync(new URL(path, SOURCE), "utf8");
const readLines = (path) =>
  read(path)
    .split("\n")
    .filter((line) => line.trim());

// "name=value" lines. Only the first = counts, because values may hold more of them.
const readPairs = (lines) =>
  Object.fromEntries(
    lines.map((line) => {
      const split = line.indexOf("=");
      return [line.slice(0, split), line.slice(split + 1)];
    }),
  );

// The lines of one kind of file, over all the faculties.
const readFaculties = (name, leftOut) =>
  readdirSync(new URL("faculties/", SOURCE))
    .filter((faculty) => faculty !== leftOut)
    .sort()
    .map((faculty) => `faculties/${faculty}/${name}.txt`)
    .filter((path) => existsSync(new URL(path, SOURCE)))
    .flatMap(readLines);

export function readDegreeData() {
  const readOwn = (name) => read(`degrees/${name}.txt`);
  const own = {
    degrees: readOwn("degrees"),
    programs: readOwn("programs"),
    combinations: readOwn("combinations"),
  };
  const added = writeFacultyDegrees(
    { ...own, lists: readOwn("lists"), leftOut: readOwn("left-out") },
    readFaculties,
  );
  const joined = Object.fromEntries(
    Object.entries(own).map(([name, text]) => [name, `${text}\n${added[name]}`]),
  );
  return readDegreeFiles({
    ...joined,
    majors: readOwn("majors"),
    exclusions: readOwn("exclusions"),
    shortNames: readOwn("short-names"),
    handbook: ["majors", "minors"].flatMap((name) => readFaculties(name)).join("\n"),
  });
}

// Turns lines of courses into { courses, unreadable }. `unreadable` lists wording that needs a line
// in a conditions.txt.
function readCourseLines(lines, { conditions, sharedWording }) {
  const courses = {};
  const unreadable = [];
  for (const line of lines) {
    const [code, title, terms, wordingOrName = "", units, , , allUnits] = line.split("|");
    const wording = sharedWording[wordingOrName] || wordingOrName;
    const notation =
      conditions[code] ??
      conditions[wordingOrName] ??
      (wording ? readHandbookWording(wording) : "");
    if (notation === null) {
      unreadable.push(`${code}|${wording}`);
      continue;
    }
    // Parts that are undefined are left out of the page.
    courses[code] = {
      title,
      terms,
      wording: wording || undefined,
      // A course that runs over several terms counts with all of them together.
      units: allUnits || units ? Number(allUnits || units) : undefined,
      ...readCondition(notation),
    };
  }
  return { courses, unreadable };
}

const codesNeededBy = ({ prerequisites, corequisites }) => [
  ...codesIn(prerequisites),
  ...codesIn(corequisites),
];

// The page's own courses, and from the rest of the Handbook the ones that `listed` needs: those
// courses, and every course that leads into them.
export function readCourses(listed) {
  const own = readCourseLines(
    readdirSync(new URL("courses/", SOURCE))
      .sort()
      .flatMap((file) => readLines(`courses/${file}`)),
    {
      sharedWording: readPairs(readLines("shared-wording.txt")),
      conditions: readPairs(readLines("conditions.txt")),
    },
  );
  const others = readCourseLines(readFaculties("courses"), {
    sharedWording: {},
    conditions: readPairs(readFaculties("conditions")),
  }).courses;

  const courses = { ...own.courses };
  const waiting = [...listed, ...Object.values(courses).flatMap(codesNeededBy)];
  while (waiting.length) {
    const code = waiting.pop();
    if (code in courses || !(code in others) || code.startsWith("DP")) continue;
    courses[code] = others[code];
    waiting.push(...codesNeededBy(others[code]));
  }
  return { courses, unreadable: own.unreadable };
}

// Codes that conditions name and UNSW still offers, but that have no line of their own.
function findOthersOffered(courses) {
  const offered = new Set(readLines("current-codes.txt").join(" ").split(/\s+/));
  const named = Object.values(courses).flatMap(codesNeededBy);
  return [...new Set(named)].filter((code) => !(code in courses) && offered.has(code));
}

const listCourses = ({ programs, majors }) =>
  [...Object.values(programs), ...Object.values(majors)].flatMap(({ groups }) =>
    groups.flatMap(({ codes }) => codes),
  );

// Gives { data, unreadable, unknownCodes }: what the page holds, and what needs a person.
export function readData() {
  const degreeData = readDegreeData();
  const { courses, unreadable } = readCourses(listCourses(degreeData));
  return {
    data: { courses, alsoOffered: findOthersOffered(courses), degreeData },
    unreadable,
    unknownCodes: findUnknownCodes(degreeData, courses),
  };
}
