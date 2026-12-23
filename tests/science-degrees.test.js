// The rules that came with the other science degrees: honours years, majors that can't go together,
// and majors that don't fit. Against what the 2027 Handbook says in words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addHonoursYear, canAddMajor, isMinor, unmetChoices } from "../src/logic/major-choice.js";
import { fitMajors } from "../src/logic/major-fit.js";
import { collectRequirements } from "../src/logic/requirements.js";
import { planCourses } from "../src/logic/study-plan.js";
import { combineSources } from "../src/logic/combination-rules.js";
import { courses, data } from "./helpers/page-data.js";

const split = (words) => words.split(" ").filter(Boolean);
const titleOf = (code) => data.majors[code].title;
const fit = (degree, majors) => fitMajors(data, { degree, majors: split(majors), courses });
const allows = (degree, chosen, major) => canAddMajor(data.degrees[degree], split(chosen), major);

test("an honours year comes with the major of the same name, and only one is chosen", () => {
  const { 3962: advanced, 3970: science } = data.degrees;
  assert.deepEqual(addHonoursYear(advanced, ["PHYSC1"], titleOf), ["PHYSC1", "PHYSGH"]);
  assert.deepEqual(addHonoursYear(advanced, ["PHYSC1", "MATHTH"], titleOf), ["PHYSC1", "MATHTH"]);
  assert.deepEqual(addHonoursYear(science, ["PHYSL1"], titleOf), ["PHYSL1"]);
  assert.ok(!allows("3962", "PHYSC1 PHYSGH", "MATHTH"));
  assert.ok(unmetChoices(advanced, ["PHYSC1"]).some(({ name }) => name === "Honours year"));
});

test("in Science, minors are instead of a second major", () => {
  for (const [degree, first, second] of [
    ["3970", "PHYSL1", "CHEMA1"],
    ["3962", "PHYSC1", "CHEMB1"],
    ["3529", "PHYSL1 ACCTA1", "CHEMA1"],
  ]) {
    assert.ok(allows(degree, first, second));
    assert.ok(allows(degree, `${first} MATHC2`, "GEOLF2"), `${degree} takes two minors`);
    assert.ok(!allows(degree, `${first} MATHC2`, second), `${degree} with a minor`);
    assert.ok(!allows(degree, `${first} ${second}`, "MATHC2"), `${degree} with two majors`);
  }
});

test("majors and minors that UNSW keeps apart can't be chosen together", () => {
  assert.ok(!allows("3970", "BIOSM1", "BIOSO1"));
  assert.ok(!allows("3962", "BIOSP1", "BIOSN1"));
  assert.ok(!allows("3970", "BIOTA1", "BIOCD2"));
  assert.ok(allows("3970", "CHEMA1", "BIOCD2"));
});

test("one major from each half always fits the degree, unless a limit is known", () => {
  // Each half's rules and an ordinary major come to the degree's own UOC.
  for (const [degree, majors] of [
    ["3970", "CHEMA1"],
    ["3962", "ANATF1 SOMSAH"],
    ["3529", "ACCTA1 PSYCA1"],
    ["3593", "ACCTA1 CLIMB1 CLIMDH"],
    ["3523", "ACCTA1 MATHU1 MATHTH"],
    ["3564", "ECONU1 MATHP1 MATHPH"],
    ["3563", "ECONV1 BIOTA1"],
    ["3134", "MATSM1 FINSA1"],
    ["3835", "MARKA1"],
    ["3154", "CHEMA1"],
  ])
    assert.deepEqual(fit(degree, majors), { over: 0, clashes: [] }, `${degree} ${majors}`);
});

test("majors that don't fit together say by how much, and which courses rule each other out", () => {
  assert.equal(fit("3970", "ANATA1 CHEMA1").over, 24);
  assert.deepEqual(fit("3970", "BIOSO1 PHYSL1").clashes, ["BEES2041 and MATH2089"]);
  assert.deepEqual(
    fit("3970", "MATHM1 MATHC2"),
    fit("3970", "MATHM1"),
    "a minor has its own check",
  );
});

test("a course taken several times counts each time", () => {
  const { sources, rules } = combineSources(data, { degree: "3956", majors: ["MATHA1", "MATHAH"] });
  const unitsOf = (code) => courses[code]?.units ?? 6;
  const { courses: taken, extra } = planCourses(sources, rules, { unitsOf });
  assert.ok(taken.has("MATH4001"));
  assert.equal(extra.get("3956"), 12, "the 18 UOC thesis is MATH4001 three times");
});

test("Medical Science: two majors share no Level 3 course", () => {
  const { tags } = collectRequirements(data, { degree: "3991", majors: ["PATHC1", "PHARC1"] });
  assert.ok(tags.size);
  assert.equal(fit("3991", "PATHC1 PHARC1").over, 0);
});

test("science majors and honours years have names that fit a course's tag", () => {
  const codes = data.degrees[3962].choices
    .flatMap(({ majors }) => majors)
    .filter((code) => !isMinor(code));
  for (const code of codes) assert.ok(data.majors[code].name.length <= 21, code);
});
