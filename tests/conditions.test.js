// Reading conditions: our notation, the Handbook's plain wording, and what a course's marks meet.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readCondition, readHandbookWording } from "../src/logic/conditions.js";
import {
  PROGRESS,
  codesIn,
  mentionsMore,
  needsOnlyCourses,
  progressTowards,
  unitsNeeded,
} from "../src/logic/expressions.js";

const prerequisitesOf = (notation) => readCondition(notation).prerequisites;

test("and, or, brackets, marks and other conditions are read", () => {
  assert.equal(prerequisitesOf("ECON1101"), "ECON1101");
  assert.deepEqual(prerequisitesOf("ECON1101|COMM1100"), { any: ["ECON1101", "COMM1100"] });
  assert.deepEqual(prerequisitesOf('(ECON1101|COMM1100:CR)&"In program 3478"'), {
    all: [{ any: ["ECON1101", "COMM1100:CR"] }, { condition: "In program 3478" }],
  });
  // "and" binds tighter than "or".
  assert.deepEqual(prerequisitesOf("ECON1101&MATH1141|COMM1100"), {
    any: [{ all: ["ECON1101", "MATH1141"] }, "COMM1100"],
  });
});

test("the same-term part and who can't enrol are told apart", () => {
  assert.deepEqual(readCondition('PHYS1131~MATH1241&!"Diploma students"'), {
    prerequisites: "PHYS1131",
    corequisites: "MATH1241",
    cannotEnrol: "Diploma students",
  });
  assert.deepEqual(readCondition(""), {
    prerequisites: undefined,
    corequisites: undefined,
    cannotEnrol: undefined,
  });
});

test("a condition with a mistake in it stops the build", () => {
  for (const wrong of ["(ECON1101", "ECON1101 COMM1100", "ECON1101&", "ECON110"])
    assert.throws(() => readCondition(wrong), wrong);
});

test("plain Handbook wording is read, and anything more is left for a person", () => {
  assert.equal(readHandbookWording("Prerequisite: ECON1101 or COMM1100."), "ECON1101 | COMM1100");
  assert.equal(
    readHandbookWording("Prerequisite: PHYS1131. Corequisite: MATH1241"),
    "PHYS1131~MATH1241",
  );
  assert.equal(readHandbookWording("Prerequisite: 48 UOC including ECON1101"), null);
  assert.equal(readHandbookWording("Enrolment in program 4501"), null);
});

test("every course in a condition is found once, without its mark", () => {
  const condition = prerequisitesOf("ECON1101&(MATH1141:CR|ECON1101)");
  assert.deepEqual([...codesIn(condition)], ["ECON1101", "MATH1141"]);
});

test("a condition is open to courses alone when some way in needs nothing more", () => {
  const withOtherWayIn = prerequisitesOf('ECON1101|"By approval"');
  assert.equal(needsOnlyCourses(withOtherWayIn), true);
  assert.equal(mentionsMore(withOtherWayIn), true);
  assert.equal(needsOnlyCourses(prerequisitesOf('ECON1101&"By approval"')), false);
  assert.equal(needsOnlyCourses(prerequisitesOf("ECON1101:CR")), false);
  assert.equal(needsOnlyCourses(undefined), true);
});

test("the units needed first are read out of a condition", () => {
  assert.equal(unitsNeeded(prerequisitesOf('"72 UOC completed"&ECON1101')), 72);
  assert.equal(unitsNeeded(prerequisitesOf("ECON1101")), 0);
});

test("marked courses count towards a condition", () => {
  const condition = prerequisitesOf('(ECON1101|COMM1100)&MATH1141:CR&"In program 3478"');
  assert.equal(progressTowards(condition, {}), PROGRESS.notYet);
  assert.equal(progressTowards(condition, { ECON1101: "done" }), PROGRESS.notYet);
  // The page can't see marks out of 100 or programs, so those are for the visitor to check.
  assert.equal(
    progressTowards(condition, { ECON1101: "done", MATH1141: "plan" }),
    PROGRESS.checkYourself,
  );
  assert.equal(progressTowards("ECON1101", { ECON1101: "now" }), PROGRESS.met);
  assert.equal(progressTowards(undefined, {}), PROGRESS.met);
});
