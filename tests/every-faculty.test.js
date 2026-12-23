// The degrees that come from src/faculties/: that they are all there, and that the rules of each
// faculty hold. Against what the 2027 Handbook says in words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { canAddMajor, unmetChoices } from "../src/logic/major-choice.js";
import { fitMajors } from "../src/logic/major-fit.js";
import { isInFaculty } from "../src/logic/faculties.js";
import { collectRequirements } from "../src/logic/requirements.js";
import { courses, data } from "./helpers/page-data.js";

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const split = (words) => words.split(" ").filter(Boolean);
const fit = (degree, majors) => fitMajors(data, { degree, majors: split(majors), courses });
const allows = (degree, chosen, major) => canAddMajor(data.degrees[degree], split(chosen), major);
const unmet = (degree, majors) =>
  unmetChoices(data.degrees[degree], split(majors)).map(({ name }) => name);

test("every undergraduate degree is there, except Canberra's and those left out with a reason", () => {
  const leftOut = read("degrees/left-out.txt")
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("="));
  for (const [code, reason] of leftOut) {
    assert.ok(reason, `${code} says why`);
    assert.ok(!data.degrees[code] && !data.majors[code], `${code} is left out`);
  }
  const canberra = new Set();
  const others = new Set();
  for (const faculty of readdirSync(new URL("../src/faculties", import.meta.url))) {
    const text = read(`faculties/${faculty}/degrees.txt`);
    const codes = [...text.matchAll(/^\[(\w+)\]/gm)].map(([, code]) => code);
    for (const code of codes) (faculty.includes("canberra") ? canberra : others).add(code);
  }
  const reasons = new Map(leftOut);
  assert.deepEqual(
    [...others].filter((code) => !data.degrees[code] && !reasons.has(code)),
    [],
  );
  assert.ok(canberra.size);
  for (const code of canberra) assert.ok(!data.degrees[code], `${code} is a Canberra degree`);
});

test("Arts needs a major and a minor in different areas, or two majors", () => {
  assert.deepEqual(unmet("3409", "HISTD1"), ["Arts minors"]);
  assert.deepEqual(unmet("3409", "HISTD1 PHILE2"), []);
  assert.deepEqual(unmet("3409", "HISTD1 PHILE1"), []);
  assert.ok(!allows("3409", "HISTD1 PHILE1", "ASIAB1"));
});

test("Arts keeps two levels of one language apart, but not two languages", () => {
  assert.ok(!allows("3409", "CHINE1", "CHINF2"));
  assert.ok(allows("3409", "CHINE1", "JAPNF2"));
});

test("Engineering double specialisations are only the pairs that the Handbook allows", () => {
  assert.ok(!allows("3773", "ENGGFH", "MINEC1"));
  assert.ok(allows("3773", "ENGGFH", "CVENJ1"));
});

test("a Media degree doesn't offer the Film Studies minor", () => {
  const offered = data.degrees[3341].choices.flatMap(({ majors }) => majors);
  assert.ok(offered.includes("HISTD2"));
  assert.ok(!offered.includes("FILMB2"));
});

test("a degree that is only an honours year shows its courses without the honours button", () => {
  assert.ok(collectRequirements(data, { degree: "4504", majors: ["HISTCH"] }).tags.size);
});

test("one specialisation from each half fits, in a degree of every faculty", () => {
  for (const [degree, majors] of [
    ["3061", "FOODJH"],
    ["3341", "MDIAN1"],
    ["3462", "ACCTA1"],
    ["3707", "AEROAH"],
    ["3778", "COMPJ1"],
    ["3785", "CVENBH COMPA1"],
    ["3795", "COMPA1"],
    ["3805", ""],
    ["3831", "MDCNAH"],
    ["4733", "ACCTA1"],
    ["4831", "DARTC1 ASIAB1"],
  ])
    assert.deepEqual(fit(degree, majors), { over: 0, clashes: [] }, `${degree} ${majors}`);
});

test("a course belongs to the faculty that teaches it", () => {
  assert.ok(isInFaculty("3502", "ACCT1511"));
  assert.ok(!isInFaculty("3502", "ARTS1190"));
  assert.ok(isInFaculty("3409", "ARTS1190"));
});

test("the business degrees offer the languages and other minors that the Handbook lists", () => {
  // Commerce and Commerce (Co-op): one optional choice in all. A language is one of them.
  assert.ok(allows("3502", "ACCTA1", "KOREF2"));
  assert.ok(!allows("3502", "ACCTA1 KOREF2", "FINSA2"));
  assert.ok(allows("3554", "FINSD1", "CHINE1"));
  assert.ok(!allows("3554", "FINSD1 CHINE1", "KOREF2"));
  assert.ok(!allows("3554", "FINSD1 CHINE2", "ACCTA2"));
  // Economics: two from business and the other faculties together.
  assert.ok(allows("3543", "ECONT1 HISTD2", "FINSA2"));
  assert.ok(!allows("3543", "ECONT1 HISTD2 FINSA2", "POLSG2"));
});

test("Commerce (International): one international choice, and one more from commerce", () => {
  assert.ok(allows("3558", "ACCTA1 JAPNF2", "FINSA2"));
  assert.ok(!allows("3558", "ACCTA1 JAPNF1", "ASIAB2"));
  assert.ok(!allows("3558", "ACCTA1 MARKA1", "FINSA2"));
  // The 24 UOC of international studies are part of the major, not on top of it.
  assert.equal(fit("3558", "ACCTA1 JAPNF1").over, 0);
});

test("a mathematics major in Actuarial Studies uses the maths that the degree already has", () => {
  for (const major of ["MATHM1", "MATHT1"]) {
    const { tags } = collectRequirements(data, { degree: "3586", majors: [major] });
    assert.ok(!tags.has("MATH1141") && !tags.has("MATH1241"), major);
  }
});
