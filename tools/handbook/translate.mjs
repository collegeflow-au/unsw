// Turns the downloaded Handbook pages into the text files in src/faculties/, one folder for each
// faculty. Whatever needs a person is listed in that folder's to-check.txt.
// Run with: node tools/handbook/translate.mjs <folder with the pages> [folder to write to]
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeCourseFiles } from "./course-files.mjs";
import {
  collectPrograms,
  placeFinePrint,
  readPage,
  writeDegree,
  writeRules,
  writeSpecialisation,
} from "./degree-files.mjs";
import { folderOf } from "./faculties.mjs";
import { readLibrary } from "./library.mjs";
import { readReadings } from "./readings.mjs";

const FILES = [
  "courses",
  "conditions",
  "programs",
  "degrees",
  "degree-minors",
  "majors",
  "minors",
  "combinations",
  "schools",
  "to-check",
];

// Collects lines for each file of each faculty.
function createFolders() {
  const folders = new Map();
  return {
    add(owner, file, lines) {
      const name = folderOf(owner.faculty);
      if (!folders.has(name))
        folders.set(name, Object.fromEntries(FILES.map((each) => [each, []])));
      folders.get(name)[file].push(...lines);
    },
    entries: () => [...folders].sort(([one], [other]) => (one < other ? -1 : 1)),
  };
}

function groupBy(list, keyOf) {
  const groups = new Map();
  for (const item of list) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return [...groups];
}

// "School of Economics|majors|ECONT1 ECONU1" lines, so that a school's items can be found.
function addSchools(folders, kind, items) {
  for (const [, owned] of groupBy(items, (item) => `${item.faculty} ${item.school}`))
    folders.add(owned[0], "schools", [
      `${owned[0].school}|${kind}|${owned.map((item) => item.code).join(" ")}`,
    ]);
}

function addDegrees(folders, context) {
  const pages = context.library.programs.map((program) => readPage(program, context));
  const singles = collectPrograms(pages, context);
  for (const { code, owner, title, name, units, lines } of singles.values())
    folders.add(owner, "programs", [
      `[${code}] ${title}|${name}|${units}`,
      ...placeFinePrint(lines),
      "",
    ]);
  for (const read of pages) {
    const { degrees, minors } = writeDegree(read, context);
    folders.add(read, "degrees", degrees);
    folders.add(read, "degree-minors", minors);
    folders.add(read, "combinations", writeRules(read, singles, context));
    const isDouble = read.parts.some(({ program }) => program !== read.code);
    if (isDouble) settleDouble(read, pages, context);
  }
  addSchools(folders, "degrees", context.library.programs);
}

// A double degree repeats what is unclear on its single degrees' pages. Only the rest is its own.
function settleDouble(read, pages, { readings, flag }) {
  const parts = read.parts.map(({ program }) => program);
  const repeated = new Set(
    pages
      .filter(({ code }) => parts.includes(code) && code !== read.code)
      .flatMap(({ flags }) => flags),
  );
  const settled = new Set(
    (readings.structures.get(read.code) ?? []).map((line) => line.replace(/^ok\|/, "")),
  );
  read.flags
    .filter((words) => !repeated.has(words) && !settled.has(words))
    .forEach((words) => flag(read, "structure", words));
}

function addSpecialisations(folders, context) {
  const isMinor = (item) => item.type === "minor";
  for (const item of context.library.specialisations)
    folders.add(item, isMinor(item) ? "minors" : "majors", writeSpecialisation(item, context));
  addSchools(
    folders,
    "majors",
    context.library.specialisations.filter((item) => !isMinor(item)),
  );
  addSchools(folders, "minors", context.library.specialisations.filter(isMinor));
}

function addCourses(folders, context) {
  for (const [, owned] of groupBy(context.library.courses, ({ faculty }) => folderOf(faculty))) {
    const { courses, conditions } = writeCourseFiles(owned, context);
    folders.add(owned[0], "courses", courses);
    folders.add(owned[0], "conditions", conditions);
  }
}

function writeFolders(folders, output) {
  rmSync(output, { recursive: true, force: true });
  for (const [name, files] of folders.entries()) {
    const place = join(output, name);
    mkdirSync(place, { recursive: true });
    for (const [file, lines] of Object.entries(files))
      if (lines.length)
        writeFileSync(join(place, `${file}.txt`), `${lines.join("\n").trimEnd()}\n`);
    const count = (file) => files[file].filter((line) => line.startsWith("[")).length;
    console.log(
      `${name}: ${files.courses.length} courses, ${count("degrees")} degrees, ${count("majors")} majors, ` +
        `${count("minors")} minors, ${files["to-check"].length} to check`,
    );
  }
}

const [pagesFolder, output = fileURLToPath(new URL("../../src/faculties/", import.meta.url))] =
  process.argv.slice(2);
if (!pagesFolder) throw new Error("Say which folder holds the downloaded pages");

const library = readLibrary(pagesFolder);
const folders = createFolders();
const context = {
  library,
  readings: readReadings(),
  listed: new Set(library.specialisations.map(({ code }) => code)),
  flag: (item, kind, words) => folders.add(item, "to-check", [`${item.code}|${kind}|${words}`]),
};
addDegrees(folders, context);
addSpecialisations(folders, context);
addCourses(folders, context);
writeFolders(folders, output);
