// Everything the downloaded pages say, read once and shared by the steps of translate.mjs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readCoursePage, readHeading, readSavedPages } from "./pages.mjs";
import { readTotalsElsewhere } from "./several-terms.mjs";
import { collectSubjects } from "./wide-rules.mjs";

const readPages = (folder, kind) =>
  readSavedPages(folder, kind).map(([code, page]) => ({ ...readHeading(code, page), page }));

// A pattern for the names of everything UNSW teaches: subjects, majors, degrees and schools.
function collectNames(items, subjects) {
  const names = items.flatMap(({ title, school }) => [
    ...title.split(/\s*[/()]\s*/),
    school.replace(/^School of /, ""),
  ]);
  const all = [...new Set([...names, ...subjects.keys()])].filter((name) => name.length > 2);
  const escaped = all.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Longer names first, so that "Policy, Power and Government" isn't read as three things.
  return new RegExp(
    `\\b(?:${escaped.sort((one, other) => other.length - one.length).join("|")})\\b`,
    "gi",
  );
}

export function readLibrary(folder) {
  const listed = JSON.parse(readFileSync(join(folder, "pages.json"), "utf8"));
  const programs = readPages(folder, "programs");
  const specialisations = readPages(folder, "specialisations");
  const elsewhere = new Map(
    [...programs, ...specialisations].flatMap(({ page }) =>
      readTotalsElsewhere(JSON.stringify(page)),
    ),
  );
  const courses = readSavedPages(folder, "courses")
    .map(([code, page]) => readCoursePage(code, page))
    .map((course) => ({ ...course, totalUnits: course.totalUnits ?? elsewhere.get(course.code) }));
  // Postgraduate courses count when an undergraduate degree lists them, which is when they are saved.
  const offered = [...new Set([...listed.courses, ...courses.map((course) => course.code)])].sort();
  const subjects = collectSubjects([...programs, ...specialisations].map(({ page }) => page));
  return {
    courses,
    programs,
    specialisations,
    offered,
    offeredSet: new Set(offered),
    known: new Set([...listed.everListed, ...offered]),
    titles: Object.fromEntries(courses.map((course) => [course.code, course.title])),
    totals: Object.fromEntries(
      courses
        .filter((course) => course.totalUnits)
        .map((course) => [course.code, course.totalUnits]),
    ),
    subjects,
    names: collectNames([...programs, ...specialisations], subjects),
  };
}
