// Reading the files in src/degrees/, and what must hold for the real ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { findUnknownCodes, readDegreeFiles } from "../src/logic/degree-files.js";
import { readData } from "../tools/read-data.mjs";

const { courses, degreeData: real } = readData().data;

const SMALL = {
  degrees: "[3566] Economics / Science|240\n3543|Economics majors|0-2|ECONT1 ECONU1\n3979",
  programs:
    "[3543] Economics|BEc|96\ncore|12|Core|ECON1101 ECON1202\npick|6|One of|ECON1101 ECON1202|Take it early.\nnote|Take care.\n\n[3979] IS|BIS",
  majors:
    "[ECONT1] Econometrics|Metrics|48\npick|6|One of|ECON2101 ECON2102\n[ECONU1] Policy|Policy|48",
  combinations:
    "swap|degree:3566 2:ECONT1/ECONU1|3543|ECON1202|MATH1141+MATH1241|Words.\ntag|3543|*|Shared|",
  exclusions: "ECON1202|MATH1141 MATH1241",
};

test("degrees, programs, majors and rules are read into their parts", () => {
  const { degrees, programs, majors, rules } = readDegreeFiles(SMALL);
  assert.deepEqual(degrees["3566"], {
    title: "Economics / Science",
    units: 240,
    programs: ["3543", "3979"],
    choices: [
      {
        program: "3543",
        name: "Economics majors",
        least: 0,
        most: 2,
        majors: ["ECONT1", "ECONU1"],
      },
    ],
  });
  assert.deepEqual(programs["3543"], {
    title: "Economics",
    name: "BEc",
    units: "96",
    otherNames: "",
    groups: [
      {
        kind: "core",
        isHonours: false,
        units: "12",
        name: "Core",
        codes: ["ECON1101", "ECON1202"],
        words: "",
      },
      {
        kind: "pick",
        isHonours: false,
        units: "6",
        name: "One of",
        codes: ["ECON1101", "ECON1202"],
        words: "Take it early.",
      },
    ],
    notes: ["Take care."],
  });
  assert.equal(majors.ECONT1.groups[0].kind, "pick");
  assert.deepEqual(rules, [
    {
      kind: "swap",
      when: [
        { least: 1, codes: ["degree:3566"] },
        { least: 2, codes: ["ECONT1", "ECONU1"] },
      ],
      words: "Words.",
      sources: ["3543"],
      courses: ["ECON1202"],
      others: ["MATH1141", "MATH1241"],
      needsAllOthers: true,
    },
    {
      kind: "tag",
      when: [{ least: 1, codes: ["3543"] }],
      words: "",
      courses: ["*"],
      tag: "Shared",
    },
  ]);
});

test("a line that can't be read stops the build", () => {
  assert.throws(() => readDegreeFiles({ ...SMALL, programs: "core|6|Core|ECON1101" }), /first/);
  assert.throws(() => readDegreeFiles({ ...SMALL, majors: "[A] A|A|6\ncroe|6|A|B" }), /croe/);
  assert.throws(() => readDegreeFiles({ ...SMALL, combinations: "swap|3543|x" }), /rule/);
  assert.throws(() => readDegreeFiles({ ...SMALL, degrees: "[1] A|6\n2|B|0-1|C1|oops" }), /oops/);
  assert.throws(() => readDegreeFiles({ ...SMALL, majors: "[A] A|A|6\nleast|6|B" }), /least/);
});

test("a code that nothing stands behind is found", () => {
  assert.deepEqual(findUnknownCodes(readDegreeFiles(SMALL), { ECON1101: {}, ECON1202: {} }), [
    "ECON2101",
    "ECON2102",
    "MATH1141",
    "MATH1241",
  ]);
});

test("every degree can be chosen with its majors, two at most for each half", () => {
  assert.equal(Object.keys(real.degrees).length, 173);
  for (const [code, { title, units, programs, choices }] of Object.entries(real.degrees)) {
    assert.ok(
      [48, 144, 192, 216, 240, 264, 288, 312].includes(units),
      `${code} ${title} has odd units`,
    );
    // Some double degrees, such as Vision Science / Clinical Optometry, are one program.
    assert.ok(programs.length === 1 || title.includes(" / "), `${code} ${title}`);
    assert.ok(programs.length <= 2, `${code} ${title}`);
    for (const { least, most, majors, name } of choices) {
      assert.ok(least <= most && most >= 1 && most <= 2, `${code}: ${name}`);
      assert.equal(new Set(majors).size, majors.length, `${code}: ${name} repeats a major`);
    }
  }
});

test("every core group's courses add up to its units", () => {
  // Industry Placements 2 and 3 are each taken in two terms, and so is the psychology project. The
  // Handbook gives the other numbers in its notes about each course.
  const times = { PSYC4073: 2, MDCN8889: 2 };
  for (const code of ["MATH4001", "OPTM8514", "DIET5001", "HLTH5004"]) times[code] = 3;
  // These run over Years 4 and 5, so they are in the cores of both.
  const timesInYearFive = { EXPT4174: 2, EXPT5179: 3, HLTH5002: 2 };
  const timesOf = (code, label) =>
    (label === "3896: Level 5 Core Courses" && timesInYearFive[code]) ||
    times[code] ||
    (/^Industry Placement [23]$/.test(courses[code].title) ? 2 : 1);
  const unitsOf = (code, label) => (courses[code].units ?? 6) * timesOf(code, label);
  // The Handbook asks for more than it lists here: see HANDOVER.md.
  const unitsMissing = {
    "ENVST1: Level 3 Core Courses": 6,
    "4701: Core Courses": 18,
    "ENGGC1: Level 4 Courses": 6,
    "ATSIAH: Thesis Core Courses": 12,
  };
  for (const [code, { groups }] of [
    ...Object.entries(real.programs),
    ...Object.entries(real.majors),
  ])
    for (const { kind, name, units, codes } of groups) {
      if (kind !== "core") continue;
      const label = `${code}: ${name}`;
      const total = codes.reduce((sum, course) => sum + unitsOf(course, label), 0);
      assert.equal(total + (unitsMissing[label] ?? 0), Number(units), label);
    }
});

// Commerce and Information Systems ask for 96 and 120 UOC, and are 192 UOC together.
test("the halves of a double degree add up to its units, or to more where they share courses", () => {
  for (const [code, { title, units, programs }] of Object.entries(real.degrees)) {
    const total = programs.reduce((sum, program) => sum + Number(real.programs[program].units), 0);
    const saysShared = real.rules.some(
      ({ when, words }) =>
        when.some(({ codes }) => codes.includes(`degree:${code}`)) &&
        words.startsWith("Some courses count towards both halves"),
    );
    // Psychological Science has 18 UOC of free electives, which its page leaves out of its own part.
    const free = programs.includes("3435") ? 18 : 0;
    if (programs.length === 1) assert.ok(total <= units, `${code} ${title}`);
    else if (free) assert.equal(total + free, units, `${code} ${title}`);
    else assert.ok(total === units || (total > units && saysShared), `${code} ${title}: ${total}`);
  }
});
