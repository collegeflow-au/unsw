// The script that reads the Handbook's enrolment wording: what it is sure of, and what it leaves to
// a person instead of guessing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readWording } from "../tools/handbook/wording/reading.mjs";

const CODES = ["ACCT1501", "ECON1101", "ECON1203", "MATH1131", "MATH1141", "MATH1231", "PHYS1121"];
const library = {
  known: new Set(CODES),
  titles: { ECON1101: "Microeconomics 1" },
  names: /\b(?:Creative Writing|English)\b/gi,
};
const read = (...lines) => readWording(lines, library);

const assertReads = (wording, notation, trust = "sure") => {
  const reading = read(wording);
  assert.equal(reading.notation, notation, wording);
  assert.equal(reading.trust, trust, wording);
};

test("plain lists, marks and units are read with certainty", () => {
  assertReads("Prerequisite: ECON1101", "ECON1101");
  assertReads("Prerequisite: ECON1101 Microeconomics 1 and ACCT1501", "ECON1101&ACCT1501");
  assertReads("Prerequisite: MATH1131 or MATH1141", "MATH1131|MATH1141");
  assertReads("Prerequisite: MATH1131 (CR)", "MATH1131:CR");
  assertReads("Prerequisite: ECON1203 or (MATH1131 and MATH1231)", "ECON1203|MATH1131&MATH1231");
  assertReads("Prerequisite: 48 UOC completed", '"48 UOC completed"');
  assertReads("Prerequisite: 65 WAM and ECON1101", '"WAM of 65 or more"&ECON1101');
});

test("courses that can be taken in the same term stand apart", () => {
  const notation = "MATH1131~PHYS1121";
  assertReads("Prerequisite: MATH1131 Corequisite: PHYS1121", notation);
  assert.equal(read("Prerequisite: MATH1131", "Corequisite: PHYS1121").notation, notation);
  assertReads("Must complete MATH1131 as a co-requisite or pre-requisite", "~MATH1131");
});

test("units in a named subject are known, and in anything else are not", () => {
  const start = "Prerequisite: 48 UOC overall, including 6 UOC at level 1 and 6 UOC at level 2 in";
  const inBoth = "6 UOC at Level 1 and 6 UOC at Level 2 in Creative Writing or English completed";
  assertReads(
    `${start} one of the following specialisations, Creative Writing or English`,
    `"48 UOC completed"&"${inBoth}"`,
  );
  assert.equal(read(`${start} something else`).trust, "unread");
});

test("a sentence that starts with or is another way in", () => {
  const { notation, why } = read("Prerequisite: MATH1131 and MATH1231. Or 65 WAM.");
  assert.equal(notation, 'MATH1131&MATH1231|"WAM of 65 or more"');
  assert.deepEqual(why, ["or in a new sentence"]);
});

test("only commas mean all of them after a plural, and are left to a person otherwise", () => {
  assertReads("Prerequisites: MATH1131, MATH1231", "MATH1131&MATH1231", "rule");
  assert.equal(read("Prerequisite: MATH1131, MATH1231").trust, "unread");
});

test("a mark and a label in the middle of a sentence are read", () => {
  assertReads(
    "Enrolled in program 7001 and prerequisite ECON1101 or a credit (≥65%) in MATH1131",
    '"Enrolled in program 7001"&(ECON1101|MATH1131:CR)',
  );
});

test("who can't enrol is kept, and excluded courses are left to the Handbook", () => {
  const wording = "Prerequisite: MATH1131. Diploma students are not permitted to enrol.";
  assertReads(wording, 'MATH1131&!"Diploma students"');
  assertReads("Prerequisite: MATH1131 Excluded: MATH1141", "MATH1131");
});

test("a comma before the last join settles the groups, and the reading says so", () => {
  assertReads(
    "Prerequisite: ECON1101 or ACCT1501, MATH1131 or MATH1141, and PHYS1121",
    "(ECON1101|ACCT1501)&(MATH1131|MATH1141)&PHYS1121",
    "rule",
  );
  const reading = read("Prerequisites: MATH1131 or MATH1141, and PHYS1121");
  assert.equal(reading.notation, "(MATH1131|MATH1141)&PHYS1121");
  assert.deepEqual([reading.trust, reading.why], ["rule", ["comma"]]);
});

test("wording that can be read in two ways, or isn't known, is left to a person", () => {
  for (const wording of [
    "Prerequisite: ECON1101 and ACCT1501 or MATH1131",
    "Prerequisite: ECON1101, ACCT1501, or MATH1131 and MATH1231",
    "Prerequisite: MATH1131 or MATH1141, MATH1231 or MATH1241",
    "Prerequisite: 3 courses chosen from ECON1101, ACCT1501",
    "Enrolled in program 7001, MATH1131 and ECON1101 or ACCT1501",
    "Prerequisite: 84 UOC overall, including ECON1101, ACCT1501, MATH1131 or MATH1141",
    "Prerequisite: A keen interest in the subject",
  ])
    assert.equal(read(wording).trust, "unread", wording);
});
