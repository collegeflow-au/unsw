// What a degree and its majors ask for, with UNSW's rules for combining them. Mostly on the real
// data, against what the 2027 Handbook says in words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { findDegrees, findMajors } from "../src/logic/degree-search.js";
import {
  canAddMajor,
  isMinor,
  keepAllowedMajors,
  startingMajors,
  unmetChoices,
} from "../src/logic/major-choice.js";
import { collectRequirements } from "../src/logic/requirements.js";
import { readDegreeData } from "../tools/read-data.mjs";

const data = readDegreeData();
const ask = (degree, majors) => collectRequirements(data, { degree, majors });
const tagsOn = ({ tags }, code) => (tags.get(code) ?? []).map(({ text }) => text);

test("nothing is asked for before a degree is chosen", () => {
  assert.deepEqual(ask(null, []).listed, []);
});

test("the degree's own courses always show, with the majors added to them", () => {
  const alone = ask("3543", []);
  assert.deepEqual(alone.listed, [
    "ECON1101",
    "ECON1102",
    "ECON1202",
    "ECON1203",
    "ECON1401",
    "ECON2101",
    "ECON2102",
    "ECON2206",
    "COMM1120",
    "COMM1140",
    "COMM1190",
    "COMM1900",
  ]);
  assert.deepEqual(tagsOn(alone, "ECON1401"), ["Core"], "there is only the degree to name");
  const withMajor = ask("3543", ["ECONT1"]);
  assert.ok(withMajor.listed.includes("ECON1401") && withMajor.listed.includes("ECON3209"));
  assert.deepEqual(tagsOn(withMajor, "ECON3209"), ["Core: Econometrics"]);
});

test("lists that are only for the side panel aren't drawn", () => {
  const { listed, sources } = ask("3502", []);
  assert.ok(!listed.includes("CDEV3000"));
  assert.ok(
    sources[0].groups.some(({ kind, codes }) => kind === "list" && codes.includes("CDEV3000")),
  );
});

test("an honours year is kept apart, but other high-numbered courses aren't", () => {
  const physics = ask("3962", ["PHYSC1", "PHYSGH"]);
  assert.ok(!physics.listed.includes("PHYS4141") && physics.honours.includes("PHYS4141"));
  const cybersecurity = ask("3502", ["INFSG1"]);
  assert.ok(cybersecurity.listed.includes("COMP6441"));
  assert.deepEqual(cybersecurity.honours, []);
});

test("Economics / Advanced Science: the physics maths stands in for the economics maths", () => {
  const all = ask("3566", ["PHYSC1", "ECONT1", "ECONV1"]);
  assert.ok(!all.listed.includes("ECON1202") && !all.listed.includes("ECON1203"));
  assert.deepEqual(tagsOn(all, "MATH1141"), ["Core: BEc, Physics", "In place of ECON1202"]);
  assert.deepEqual(tagsOn(all, "ECON2101"), [
    "Core: BEc, Econometrics, Macro finance",
    "Shared: 2 can count twice",
  ]);
  assert.deepEqual(tagsOn(all, "PHYS1131"), ["Pick 1 of 2: Physics"]);
  assert.ok(all.notes.some((words) => words.includes("36 UOC")));

  // Without a science major there is no maths to count, but the rule is still worth reading.
  const economicsOnly = ask("3566", ["ECONT1"]);
  assert.ok(economicsOnly.listed.includes("ECON1202"));
  assert.ok(economicsOnly.notes.some((words) => words.includes("in place of ECON1202")));
});

test("Economics / Science: either first maths course will do", () => {
  const all = ask("3563", ["PHYSL1"]);
  assert.deepEqual(tagsOn(all, "MATH1131"), ["Pick 1 of 2: BEc, Physics", "In place of ECON1202"]);
  assert.deepEqual(tagsOn(all, "MATH2089"), ["Core: BEc, Physics", "In place of ECON1203"]);
});

test("Actuarial Studies / Commerce: COMM1900 replaces the exempted first-year courses", () => {
  const { listed, sources } = ask("3155", ["ACCTA1"]);
  for (const code of ["COMM1100", "COMM1110", "COMM1140", "COMM1150", "COMM1190"])
    assert.ok(!listed.includes(code), code);
  assert.ok(listed.includes("COMM1900") && listed.includes("COMM1240"));
  const commerce = sources.find(({ code }) => code === "3502");
  assert.equal(commerce.groups[0].units, "18", "48 UOC less the five courses");
});

test("two commerce majors: what they share counts once, apart from the exceptions", () => {
  const both = ask("3502", ["ACCTA1", "FINSA1"]);
  assert.ok(tagsOn(both, "ACCT3563").includes("Counts to both majors"));
  assert.ok(tagsOn(both, "FINS3626").includes("Counts to both majors"));
  assert.ok(tagsOn(both, "COMM3020").includes("Counts to one major only"));
  assert.equal(tagsOn(both, "FINS2615").length, 1, "only Finance lists it");
  const analytics = ask("3502", ["COMMJ1", "MARKD1"]);
  assert.ok(tagsOn(analytics, "COMM1190").includes("Shared: 1 can count twice"));
});

test("Commerce / Information Systems with Cybersecurity moves the overlapping courses", () => {
  const { sources } = ask("3584", ["INFSG1"]);
  const codesOf = (wanted) =>
    sources.find(({ code }) => code === wanted).groups.flatMap(({ codes }) => codes);
  assert.ok(!codesOf("3979").includes("INFS1701") && codesOf("INFSG1").includes("INFS1701"));
  assert.ok(codesOf("3979").includes("INFS2822") && !codesOf("INFSG1").includes("INFS2822"));
});

test("a rule for one exact degree leaves double degrees alone", () => {
  const financeIn = (degree) =>
    ask(degree, ["FINSA1"])
      .sources.find(({ code }) => code === "FINSA1")
      .groups.flatMap(({ codes }) => codes);
  assert.ok(!financeIn("3543").includes("COMM1180"));
  assert.ok(financeIn("3521").includes("COMM1180"));
});

test("at most two majors in each half, and only what the lists allow", () => {
  const { 3566: double, 3543: economics, 3586: actuarial, 3587: coop } = data.degrees;
  assert.ok(canAddMajor(double, ["PHYSC1", "ECONT1"], "ECONV1"));
  assert.ok(!canAddMajor(double, ["PHYSC1", "ECONT1", "ECONV1"], "ECONU1"));
  assert.ok(canAddMajor(economics, ["ECONT1"], "FINSA1"));
  assert.ok(!canAddMajor(economics, ["ECONT1", "ECONV1"], "FINSA1"));
  assert.ok(!canAddMajor(actuarial, ["ACTLE1"], "MATHE1"));
  assert.ok(canAddMajor(actuarial, ["ACTLE1"], "FINSA1"));
  assert.ok(!canAddMajor(coop, ["ACTLE1"], "FINSA1"));
});

test("a degree starts with the major it can't do without, and says what is missing", () => {
  assert.deepEqual(startingMajors(data.degrees[3134]), ["MATSM1"]);
  assert.deepEqual(startingMajors(data.degrees[3566]), []);
  assert.deepEqual(startingMajors(data.degrees[3521]), []);
  const missing = (majors) => unmetChoices(data.degrees[3521], majors).map(({ name }) => name);
  assert.deepEqual(missing([]), ["Commerce majors"]);
  assert.deepEqual(missing(["ACCTA1"]), []);
});

test("every degree with every pair of majors or minors it allows only names courses it has", () => {
  for (const [code, degree] of Object.entries(data.degrees)) {
    const majors = degree.choices.flatMap((choice) => choice.majors);
    for (const first of majors)
      for (const second of majors) {
        if (first >= second || !canAddMajor(degree, [first], second)) continue;
        const { sources, listed, tags, choiceBoxes } = ask(code, [first, second]);
        for (const { groups } of sources)
          for (const { codes, units } of groups)
            assert.ok(codes.length && !units.startsWith("-"), `${code} ${first} ${second}`);
        for (const drawn of listed)
          if (choiceBoxes.has(drawn)) assert.ok(choiceBoxes.get(drawn).codes.length, drawn);
          else assert.ok(tags.get(drawn)?.length, `${drawn} has no tag`);
      }
  }
});

test("degrees are found by name, short name, code or major", () => {
  const find = (query) => findDegrees(data, query);
  assert.equal(find("").length, 173);
  assert.equal(
    find("econ adv")
      .map(({ code }) => code)
      .join(" "),
    "3564 3566",
  );
  assert.equal(find("econ adv sci")[0].code, "3566");
  assert.deepEqual(
    find("BEc/Adv BSc").map(({ code }) => code),
    ["3564", "3566"],
  );
  assert.equal(find("BEc/BAdvSci")[0].code, "3566");
  assert.equal(find("3521")[0].title, "Commerce / Economics");
  assert.equal(find("science commerce")[0].title, "Commerce / Science");
  assert.equal(find("arts")[0].title, "Arts");
  assert.deepEqual(find("dentistry"), []);
  const physics = find("physics");
  assert.ok(physics.length && physics.every(({ major }) => major === "Physics"));
});

test("majors come back in the degree's own order, without any it doesn't allow", () => {
  const degree = data.degrees["3543"];
  const chosen = keepAllowedMajors(degree, ["ECONU1", "PHYSC1", "ECONT1", "GONE1"]);
  assert.deepEqual(chosen, keepAllowedMajors(degree, ["ECONT1", "ECONU1"]));
  assert.deepEqual([...chosen].sort(), ["ECONT1", "ECONU1"]);
  const everyMajor = degree.choices.flatMap(({ majors }) => majors);
  const kept = keepAllowedMajors(degree, everyMajor);
  assert.equal(kept.filter((code) => !isMinor(code)).length, 2);
  assert.ok(kept.filter(isMinor).length <= 2);
});

test("each major knows which half of the degree it belongs to", () => {
  const programs = ask("3566", ["ECONT1", "PHYSC1"])
    .sources.filter(({ isMajor }) => isMajor)
    .map(({ code, program }) => [code, program]);
  assert.deepEqual(programs, [
    ["ECONT1", "3543"],
    ["PHYSC1", "3962"],
  ]);
});

test("a major's search box offers only what can still be added", () => {
  const search = (degree, program, chosen, query = "") =>
    findMajors(data, { degree, program, chosen }, query).map(({ name, majors }) => [
      name,
      majors.map(({ code }) => code),
    ]);
  assert.deepEqual(search("3566", "3543", ["ECONT1"]), [
    ["Economics majors", ["ECONU1", "ECONV1"]],
  ]);
  assert.deepEqual(search("3566", "3543", ["ECONT1", "ECONV1"]), []);
  const [[, scienceMajors]] = search("3566", "3962", ["PHYSC1"]);
  assert.ok(scienceMajors.includes("MATHJ1") && !scienceMajors.includes("PHYSC1"));
  assert.deepEqual(search("3566", "3962", ["PHYSC1", "MATHJ1"]), []);
  // By name in any word order, by short name and by code.
  for (const query of ["markets macro", "macro finance", "econv"])
    assert.deepEqual(search("3566", "3543", [], query), [["Economics majors", ["ECONV1"]]], query);
  assert.deepEqual(search("3566", "3543", [], "physics"), []);
  // One co-op major at most, then one from the other lists together.
  const names = (chosen) => search("3554", "3554", chosen).map(([name]) => name);
  assert.deepEqual(names([]), ["Co-op majors", "Optional second major", "Language majors"]);
  assert.deepEqual(names(["FINSD1"]), ["Optional second major", "Language majors"]);
  assert.deepEqual(names(["FINSD1", "ACCTA1"]), []);
});

test("every course that can stand in for another says so, whichever one the major asks for", () => {
  const all = ask("3566", ["PHYSC1", "ECONT1", "MATHC2"]);
  for (const code of ["MATH1031", "MATH1131", "MATH1141"])
    assert.ok(tagsOn(all, code).includes("In place of ECON1202"), code);
  for (const code of ["MATH1041", "MATH1231", "MATH1241"])
    assert.ok(tagsOn(all, code).includes("In place of ECON1203"), code);
  assert.deepEqual(tagsOn(all, "MATH1041"), ["In place of ECON1203"], "nothing about Physics");
  assert.ok(!all.listed.includes("MATH1041"), "it isn't added to the chart for that");
  // The same for every rule of this kind.
  const commerce = ask("3529", ["PHYSL1", "ACCTA1"]);
  assert.ok(tagsOn(commerce, "PSYC1111").includes("In place of COMM1110"));
});

test("stand-ins join the choice wherever the course they replace is a prerequisite", () => {
  const widened = (degree, majors, condition) => ask(degree, majors).widenCondition(condition);
  // The Handbook's page for ECON2107 lists MATH1041 but not the other two.
  assert.deepEqual(widened("3566", ["PHYSC1"], { any: ["ECON1203", "MATH1041"] }), {
    any: ["ECON1203", "MATH1041", "MATH1231:ask", "MATH1241:ask"],
  });
  assert.deepEqual(widened("3586", ["INFSA1"], "COMM1190"), {
    any: ["COMM1190", "MATH1151:ask", "MATH1251:ask"],
  });
  const both = { all: ["COMM1180", { condition: "72 UOC completed" }] };
  assert.deepEqual(widened("3543", ["FINSA1"], both), {
    all: [
      { any: ["COMM1180", { all: ["COMM1140:ask", "ECON1102:ask"] }] },
      { condition: "72 UOC completed" },
    ],
  });
  // Nothing is added where a course you have to take is on the list already, or either of a pick.
  const settled = { any: ["ECON1203", "MATH1241"] };
  assert.equal(widened("3566", ["PHYSC1"], settled), settled);
  const either = { any: ["ECON1203", "MATH1231", "MATH1241"] };
  assert.equal(widened("3563", ["PHYSL1"], either), either);
  // Without the rule there is nothing to add.
  assert.equal(widened("3502", ["INFSA1"], "COMM1190"), "COMM1190");
  assert.equal(widened(null, [], "COMM1190"), "COMM1190");
});
