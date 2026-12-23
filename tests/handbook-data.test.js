// Checks the files in src/faculties/, which tools/handbook/translate.mjs makes from the Handbook.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readCondition } from "../src/logic/conditions.js";

const FACULTIES = fileURLToPath(new URL("../src/faculties/", import.meta.url));

// Every line of one kind of file, over all the faculties.
const readLines = (name) =>
  readdirSync(FACULTIES)
    .map((faculty) => join(FACULTIES, faculty, `${name}.txt`))
    .filter((path) => existsSync(path))
    .flatMap((path) => readFileSync(path, "utf8").split("\n"))
    .filter(Boolean);

const findRepeats = (items) => items.filter((item, index) => items.indexOf(item) !== index);
const findCodes = (text) => text.match(/\b[A-Z]{4}\d{4}\b/g) ?? [];

const courses = readLines("courses").map((line) => line.split("|"));
const courseCodes = new Set(courses.map(([code]) => code));

test("every course in the faculty files is complete, and there only once", () => {
  for (const [code, title, terms, , units, school] of courses) {
    assert.match(code, /^[A-Z]{4}\d{4}$/);
    assert.ok(title, `${code} has no title`);
    assert.match(terms, /^S?1?2?3?$/, `${code} has odd terms "${terms}"`);
    assert.match(units, /^\d*$/, `${code} has odd units "${units}"`);
    assert.ok(school, `${code} has no school`);
  }
  assert.deepEqual(findRepeats(courses.map(([code]) => code)), []);
});

test("every condition in the faculty files can be read, and belongs to a course", () => {
  for (const line of readLines("conditions")) {
    const [code] = line.split("=", 1);
    assert.ok(courseCodes.has(code), `${code} has a condition but no line in courses.txt`);
    assert.doesNotThrow(() => readCondition(line.slice(code.length + 1)), line);
  }
});

test("every degree, major and minor is there once, with what it asks for", () => {
  for (const name of ["programs", "degrees", "degree-minors", "majors", "minors"]) {
    const sections = readLines(name).join("\n").split(/^\[/m).slice(1);
    assert.deepEqual(findRepeats(sections.map((section) => section.slice(0, 6))), [], name);
    // Some degrees ask for nothing besides their majors, so only programs.txt may hold empty ones.
    const empty = sections.filter((section) => !section.trim().includes("\n"));
    if (name !== "programs") assert.deepEqual(empty, [], `${name}.txt has empty sections`);
  }
});

test("every course that a degree, major or minor lists has a line of its own", () => {
  // A line's last words are the Handbook's, which may name courses that are long gone.
  const lists = ["programs", "majors", "minors"].flatMap(readLines);
  const rules = readLines("combinations").filter((line) => !line.startsWith("note|"));
  const listed = [
    ...lists.flatMap((line) => findCodes(line.split("|")[3] ?? "")),
    ...rules.flatMap((line) => findCodes(line.split("|").slice(0, -1).join("|"))),
  ];
  assert.deepEqual(
    [...new Set(listed)].filter((code) => !courseCodes.has(code)),
    [],
  );
});
