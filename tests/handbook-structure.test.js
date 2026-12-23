// The script that reads what a degree, major or minor asks for, and what a person's reading changes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { placeFinePrint } from "../tools/handbook/degree-files.mjs";
import { applyReading } from "../tools/handbook/readings.mjs";
import { readStructure } from "../tools/handbook/structure.mjs";

const GROUPS = { core: "CC", electives: "PE", oneOf: "one_of_the_following", free: "FE" };

const course = (code, units, connector) => ({
  academic_item_code: code,
  academic_item_type: { value: "subject" },
  academic_item_credit_points: String(units),
  parent_connector: { value: connector },
});

// Courses that no part lists, so that rules such as "any Level 2 Chemistry course" have some to find.
const OTHERS = ["CHEM2011", "CHEM3011", "CHEM4011"];

const rule = (words, ...starts) => ({
  description: words,
  rule: JSON.stringify({
    operator_group_members: starts.map((start) => ({
      map: { field: "code", operator_value: "STARTSWITH", input_value: start },
    })),
  }),
});

// One part of a page. `codes` are courses of 6 UOC, or of the size after a colon.
function part(group, title, { says = "", codes = "", parts = [], boxes = [], rules = [] } = {}) {
  const connector = group === "oneOf" ? "OR" : "AND";
  return {
    title,
    description: says,
    vertical_grouping: { value: GROUPS[group] },
    credit_points: boxes[0],
    credit_points_max: boxes[1],
    relationship: codes
      .split(" ")
      .filter(Boolean)
      .map((each) => course(each.slice(0, 8), each.split(":")[1] ?? 6, connector)),
    container: parts,
    dynamic_relationship: rules,
  };
}

function read(units, ...container) {
  const flags = [];
  const offered = [...(JSON.stringify(container).match(/[A-Z]{4}\d{4}/g) ?? []), ...OTHERS];
  const library = { offered, subjects: new Map() };
  const page = { curriculumStructure: { container } };
  const [own] = readStructure({ code: "TESTA1", units }, page, library, (...said) =>
    flags.push(said),
  );
  const lines = own.lines.map(({ kind, units: amount, name, codes, words }) =>
    codes ? `${kind}|${amount}|${name}|${codes.join(" ")}` : `note|${words}`,
  );
  return { lines, flags };
}

test("core courses, one of a few, and electives", () => {
  const { lines, flags } = read(
    30,
    part("core", "Level 1 Core", {
      says: "Students must take 18 UOC of the following courses.",
      parts: [
        part("core", "Level 1 Core", { codes: "ECON1101 ECON1102" }),
        part("oneOf", "One of the following:", { codes: "MATH1131 MATH1141" }),
      ],
    }),
    part("electives", "Electives", {
      says: "Students must take 12 UOC of the following courses.",
      codes: "ECON2101 ECON2102 ECON2103",
    }),
  );
  assert.deepEqual(flags, []);
  assert.deepEqual(lines, [
    "core|12|Level 1 Core|ECON1101 ECON1102",
    "pick|6|One of the following|MATH1131 MATH1141",
    "elective|12|Electives|ECON2101 ECON2102 ECON2103",
  ]);
});

test("two theses that each meet the total are options", () => {
  const { lines } = read(
    12,
    part("core", "Thesis", {
      says: "Students must take 12 UOC of the following courses.",
      parts: [
        part("core", "Thesis A", { codes: "CVEN4050 CVEN4051" }),
        part("core", "Research Thesis", { codes: "CVEN4951:4 CVEN4952:4 CVEN4953:4" }),
      ],
    }),
  );
  assert.deepEqual(lines, [
    "elective|0 or 12|Thesis A|CVEN4050 CVEN4051",
    "elective|0 or 12|Research Thesis|CVEN4951 CVEN4952 CVEN4953",
    "note|Thesis: choose one of these options: Thesis A; Research Thesis.",
  ]);
});

test("a sentence wins over the number box, unless only the box fits the page's total", () => {
  const says = "Students must take 12 UOC of the following courses.";
  const codes = "ECON2101 ECON2102 ECON2103";
  const readWith = (units) =>
    read(units, part("electives", "Electives", { says, codes, boxes: [6, 6] }));
  assert.match(readWith(12).lines[0], /^elective\|12\|/);
  assert.match(readWith(6).lines[0], /\|6\|/);
});

test("a rule for two levels means either of them", () => {
  const { lines } = read(
    6,
    part("electives", "Electives", {
      says: "Students must take 6 UOC of the following courses.",
      rules: [rule("any level 2/3 Chemistry course", "CHEM2", "CHEM3")],
    }),
  );
  assert.deepEqual(lines, ["elective|6|Electives|CHEM2011 CHEM3011"]);
});

test("a part that asks for units and lists nothing is flagged", () => {
  const says = "Students must take 6 UOC of the following courses.";
  const { lines, flags } = read(6, part("electives", "Electives", { says }));
  assert.deepEqual(lines, ["note|Electives: 6 UOC."]);
  assert.deepEqual(flags, [["empty", "Electives asks for 6 UOC but lists nothing"]]);
});

test("a page that doesn't add up is flagged", () => {
  const { flags } = read(48, part("core", "Core", { codes: "ECON1101 ECON1102" }));
  assert.deepEqual(flags, [["total", "The Handbook asks for 48 UOC but lists 12 UOC."]]);
});

test("a degree's own units leave out free electives and General Education", () => {
  const says = (units) => `Students must take ${units} UOC of the following courses.`;
  const [own] = readStructure(
    { code: "3999", units: 24 },
    {
      curriculumStructure: {
        container: [
          part("core", "Disciplinary Component", { codes: "CHEM2011 CHEM3011" }),
          part("free", "Free Electives", { says: says(12) }),
        ],
      },
    },
    { offered: OTHERS, subjects: new Map() },
    () => {},
  );
  assert.equal(own.units, 12);
});

test("a note about one list goes at the end of its line", () => {
  const lines = ["elective|6|Electives|CHEM2011", "note|Electives: At Level 3.", "note|Others"];
  assert.deepEqual(placeFinePrint(lines), [
    "elective|6|Electives|CHEM2011|At Level 3.",
    "note|Others",
  ]);
});

test("a person's reading changes the lines it names and settles the flags it names", () => {
  const reading = ["- core|6|Core|ECON1101", "+ elective|6|Core|ECON1101", "ok|Too short"];
  const lines = ["note|First", "core|6|Core|ECON1101", "note|Last"];
  assert.deepEqual(applyReading(reading, lines, ["Too short", "Another"]), {
    lines: ["note|First", "elective|6|Core|ECON1101", "note|Last"],
    flags: ["Another"],
  });
});

test("a reading of a line that UNSW has changed since is dropped and flagged", () => {
  const lines = ["core|12|Core|ECON1101 ECON1102"];
  const { lines: kept, flags } = applyReading(["- core|6|Core|ECON1101", "ok|Too short"], lines, [
    "Too short",
  ]);
  assert.deepEqual(kept, lines);
  assert.equal(flags.length, 2);
});
