// The link that carries a plan to another device.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readPlan, writePlan } from "../src/logic/plan-link.js";

const OFF = {
  showsConnected: false,
  showsHonours: false,
  showsPlanned: false,
};
const PLAN = {
  degree: "3566",
  majors: ["PHYSC1", "ECONT1"],
  settings: { ...OFF, showsHonours: true, showsPlanned: true },
  look: "dark",
  marks: {
    MATH1131: "done",
    ECON1102: "done",
    ECON1101: "done",
    PHYS1121: "now",
    ECON2101: "plan",
  },
};
const LINK =
  "#plan=1&degree=3566&majors=PHYSC1.ECONT1&show=honours.planned&look=dark&done=ECON1101.1102.MATH1131&now=PHYS1121&next=ECON2101&courses=5";

// Links are kept in messages, so if this fails, give the new form a new number and read both.
test("a plan is written the way older links are", () => assert.equal(writePlan(PLAN), LINK));

test("a link gives back the plan it was made from", () => {
  assert.deepEqual(readPlan(LINK), { plan: PLAN });
  const bare = { degree: null, majors: [], settings: OFF, look: null, marks: {} };
  assert.deepEqual(readPlan(writePlan(bare)), { plan: bare });
});

test('links from when there was an "All alternative arrows" button still open', () => {
  const older = LINK.replace("show=honours", "show=honours.alternatives");
  assert.deepEqual(readPlan(older), { plan: PLAN });
});

test("a link that lost its end is noticed, wherever it was cut", () => {
  for (let length = "#plan=1".length; length < LINK.length; length++)
    assert.deepEqual(
      readPlan(LINK.slice(0, length)),
      { problem: "incomplete" },
      `cut at ${length}`,
    );
});

test("punctuation after a link, and parts added by an app, make no difference", () => {
  assert.deepEqual(readPlan(`${LINK}).`), { plan: PLAN });
  assert.deepEqual(readPlan(`${LINK}&fbclid=abc_123`), { plan: PLAN });
});

test("addresses that aren't plans are left alone, and later versions are recognised", () => {
  for (const ending of ["", "#", "#chart", "#planet=1"]) assert.equal(readPlan(ending), null);
  assert.deepEqual(readPlan("#plan=2&anything=else"), { problem: "newer" });
});

test("only codes come out of a link, whatever is put in it", () => {
  const { plan } = readPlan(
    "#plan=1&degree=__proto__&majors=constructor.<b>.FINSA1&show=toString&look=red&done=<img>.1101.ECON1101&courses=1",
  );
  assert.deepEqual(plan, {
    degree: null,
    majors: ["FINSA1"],
    settings: OFF,
    look: null,
    marks: { ECON1101: "done" },
  });
});

test("a full degree's plan stays short enough for any app", () => {
  const codes = Array.from(
    { length: 48 },
    (_, index) => `${"ABCDEFGH"[index % 8]}CON${1000 + index}`,
  );
  const marks = Object.fromEntries(codes.map((code) => [code, "done"]));
  assert.ok(writePlan({ ...PLAN, marks }).length < 500);
});
