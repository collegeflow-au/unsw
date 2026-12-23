// Minors: UNSW's rules for each one, and how well each fits every degree and major. On the real
// data, against what the 2027 Handbook says in words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCatalogue } from "../src/logic/catalogue.js";
import { countChosen } from "../src/logic/choice-boxes.js";
import { findMajors } from "../src/logic/degree-search.js";
import { KINDS, canAddMajor } from "../src/logic/major-choice.js";
import { writeForCopying } from "../src/logic/mermaid-source.js";
import { COUNTS, fitMinor } from "../src/logic/minor-fit.js";
import { collectRequirements } from "../src/logic/requirements.js";
import { courses, data } from "./helpers/page-data.js";

const split = (words) => words.split(" ").filter(Boolean);
const fit = (degree, majors, minor, marked = "") =>
  fitMinor(data, { degree, majors: split(majors), minor, marked: split(marked), courses });
const codesThat = ({ picks }, counts) =>
  picks.filter(({ place }) => place.counts === counts).map(({ code }) => code);
const groupsOf = (degree, majors, code) =>
  collectRequirements(data, { degree, majors: split(majors) }).sources.find(
    (source) => source.code === code,
  ).groups;
const coreOf = (degree, majors, code) =>
  groupsOf(degree, majors, code)
    .filter(({ kind }) => kind === "core")
    .flatMap(({ codes }) => codes);
const notesOf = (degree, majors) =>
  collectRequirements(data, { degree, majors: split(majors) }).notes.join(" ");

test("Economics / Advanced Science: what each minor adds beside Physics", () => {
  const behavioural = fit("3566", "PHYSC1", "ECONO2");
  assert.deepEqual(behavioural.added, [], "every course already counts");
  assert.equal(behavioural.over, 0);
  const mathematics = fit("3566", "PHYSC1", "MATHC2");
  assert.equal(mathematics.added.length, 2);
  assert.equal(mathematics.over, 0);
  assert.deepEqual(codesThat(mathematics, COUNTS.already).sort(), [
    "MATH1141",
    "MATH1241",
    "MATH2069",
    "MATH2089",
  ]);
});

// "Free Electives" and "General Education" on each degree's page.
test("the elective room before a minor matches the Handbook's own figures", () => {
  const roomOf = (degree, majors) => {
    const { room } = fit(degree, majors, degree === "3979" ? "COMMI2" : "ECONO2");
    return [room.free, room.generalEducation];
  };
  assert.deepEqual(roomOf("3502", "ACCTA1"), [36, 12]);
  assert.deepEqual(roomOf("3543", ""), [36, 12]);
  assert.deepEqual(roomOf("3586", ""), [36, 12]);
  assert.deepEqual(roomOf("3979", ""), [12, 12]);
  assert.deepEqual(roomOf("3970", "PHYSL1"), [36, 12]);
  assert.equal(fit("3543", "", "ECONO2").room.halves[0].units, 12, "Business School electives");
});

test("each degree's own limit on minors holds", () => {
  const allows = (degree, chosen, minor) => canAddMajor(data.degrees[degree], split(chosen), minor);
  assert.ok(allows("3502", "ACCTA1 FINSA1", "ECONO2"));
  assert.ok(!allows("3502", "ACCTA1 ECONO2", "FINSA2"), "Commerce: one");
  assert.ok(allows("3543", "ECONT1 ECONU1 ECONO2", "MATHC2"), "Economics: two from outside it");
  assert.ok(!allows("3543", "FINSA1 ECONO2", "MATHC2"), "with its other majors counted in");
  assert.ok(allows("3543", "FINSA1", "MATHC2"));
  assert.ok(!allows("3586", "ACTLE1 FINSA1", "ECONO2"), "Actuarial: one major or minor");
  assert.ok(allows("3586", "ACTLE1", "ECONO2"));
  assert.ok(!allows("3587", "ACTLE1", "ECONO2"));
  assert.ok(!allows("3554", "ACCTB1 FINSA1", "ECONO2"));
  assert.ok(allows("3970", "PHYSL1 ECONO2", "MATHC2"), "Science: two");
  assert.ok(!allows("3970", "PHYSL1 ECONO2 MATHC2", "MGMTJ2"));
  // Two lists in the science half of this one, with one limit between them.
  assert.ok(allows("3566", "PHYSC1 MATHC2", "FINSA2"));
  assert.ok(!allows("3566", "PHYSC1 MATHC2 ECONO2", "FINSA2"));
  // One from the commerce half and two from the science half.
  assert.ok(allows("3529", "ACCTA1 PHYSL1 FINSA2 MATHC2", "MATHD2"));
});

test("a minor can't have the major's name, and unlisted ones come with a warning", () => {
  const listsFor = (degree, program, chosen) =>
    findMajors(data, { degree, program, chosen: split(chosen), kind: KINDS.minor }, "");
  const codes = (lists) => lists.flatMap(({ majors }) => majors.map(({ code }) => code));
  assert.ok(codes(listsFor("3502", "3502", "ACCTA1")).includes("FINSA2"));
  assert.ok(!codes(listsFor("3502", "3502", "FINSA1")).includes("FINSA2"));
  assert.deepEqual(listsFor("3566", "3543", "PHYSC1"), []);
  const [science, economics] = listsFor("3566", "3962", "PHYSC1");
  assert.match(science.caution, /up to two minors/);
  assert.match(economics.caution, /Economics degree on its own/);
  assert.ok(!codes([science]).includes("PHYSC2"));
  assert.equal(listsFor("3502", "3502", "")[0].caution, undefined);
});

test("courses that stand in for others, by degree", () => {
  assert.ok(coreOf("3586", "ACCTA2", "ACCTA2").includes("COMM1240"));
  assert.ok(coreOf("3502", "ACCTA2", "ACCTA2").includes("COMM1140"));
  assert.ok(coreOf("3155", "ECONF2", "ECONF2").includes("COMM1900"));
  assert.ok(coreOf("3586", "ECONF2", "ECONF2").includes("ECON1101"));
  assert.ok(coreOf("3521", "IBUSA2", "IBUSA2").includes("COMM1900"));
  assert.ok(coreOf("3543", "IBUSA2", "IBUSA2").includes("ECON1102"));
  assert.ok(coreOf("3502", "IBUSA2", "IBUSA2").includes("COMM1150"));
  assert.ok(coreOf("3543", "ECONO2", "ECONO2").includes("ECON1101"));
  assert.ok(!coreOf("3502", "ECONO2", "ECONO2").includes("ECON1101"), "a choice in Commerce");
  assert.ok(!coreOf("3155", "FINSR2", "FINSR2").includes("COMM1190"));
  assert.ok(coreOf("3586", "FINSR2", "FINSR2").includes("COMM1190"), "only Comm/Actl swaps it");
  for (const code of ["MATH1151", "MATH1251"])
    assert.ok(coreOf("3154", "PHYSL1 MATHC2", "MATHC2").includes(code));
  assert.ok(coreOf("3502", "INFSG2", "INFSG2").includes("COMP6441"));
});

test("Business Analytics with Information Systems: INFS1603, and one more elective", () => {
  const modelling = (degree, majors) =>
    groupsOf(degree, majors, "COMMJ2").find(({ kind }) => kind === "elective").units;
  assert.equal(modelling("3502", "FINSA1 COMMJ2"), "6 or more");
  for (const [degree, majors] of [
    ["3502", "INFSA1 COMMJ2"],
    ["3554", "INFSB1 COMMJ2"],
    ["3543", "INFSA2 COMMJ2"],
    ["3584", "FINSA1 COMMJ2"],
    ["3671", "COMMJ2"],
  ]) {
    assert.ok(!coreOf(degree, majors, "COMMJ2").includes("COMM2822"), `${degree} ${majors}`);
    assert.equal(modelling(degree, majors), "12 or more", `${degree} ${majors}`);
  }
  // The Information Systems minor has no electives, so the extra one goes in the major.
  assert.ok(!coreOf("3502", "COMMJ1 INFSA2", "COMMJ1").includes("COMM2822"));
  assert.ok(coreOf("3502", "COMMJ1 INFSA2", "INFSA2").includes("INFS1603"));
});

test("minors that can't share courses with a major take their own", () => {
  const shared = (degree, majors, minor) => codesThat(fit(degree, majors, minor), COUNTS.already);
  const swapped = (degree, majors, minor) =>
    fit(degree, majors, minor)
      .added.filter(({ place }) => place.isSwapped)
      .map(({ code }) => code);
  // COMM1190 is in both the major and the Information Systems minor.
  assert.deepEqual(swapped("3502", "COMMJ1", "INFSA2"), ["COMM1190"]);
  assert.deepEqual(shared("3502", "FINSA1", "INFSA2"), ["COMM1190"], "the degree's own can count");
  // Finance and Financial Technology have no such rule.
  assert.ok(shared("3502", "FINSA1", "FINSR2").includes("FINS2618"));
  // Commerce / Information Systems: both go to the minor.
  assert.deepEqual(swapped("3584", "FINSA1", "INFSG2").sort(), ["INFS1701", "INFS2701"]);
});

test("a second minor has 18 UOC of its own", () => {
  // Each of these shares more than that with the majors, so one of the two has to give way.
  const alone = (minor) => fit("3529", "FINSA1 PHYSL1", minor).added.length;
  const together = fit("3529", "FINSA1 PHYSL1 FINSR2", "MATHC2");
  const other = fit("3529", "FINSA1 PHYSL1 MATHC2", "FINSR2");
  assert.deepEqual([together.isHeldBack, other.isHeldBack], [true, false]);
  assert.equal(together.added.length, alone("MATHC2") + 1);
  assert.equal(other.added.length, alone("FINSR2"));
  assert.equal(together.picks.filter(({ place }) => !place.isLimited).length * 6, 18);
  // These two don't, so nothing changes.
  assert.equal(fit("3566", "PHYSC1 ECONO2", "MATHC2").isHeldBack, false);
});

test("a course that gives no credit beside one you need is a clash, with the reason", () => {
  assert.deepEqual(fit("3543", "", "MARKA2").clashes, ["ECON1101 and COMM1100"]);
  assert.match(notesOf("3543", "MARKA2"), /lets ECON1101 stand in/);
  assert.match(notesOf("3521", "MARKA2"), /lets COMM1900 stand in/);
  assert.doesNotMatch(notesOf("3521", "MARKA2"), /lets ECON1101/);
  assert.deepEqual(fit("3521", "", "TABLC2").clashes, ["ECON1102 and COMM1150"]);
  assert.deepEqual(fit("3502", "", "MARKA2").clashes, []);
  // Either first maths course rules ECON1202 out.
  assert.match(fit("3529", "PHYSL1", "ECONF2").clashes.join(), /ECON1202/);
  // A course already marked counts as one the visitor needs.
  assert.equal(fit("3543", "", "MATHD2").countsOf("MATH2901"), COUNTS.extra);
  assert.equal(fit("3543", "", "MATHD2", "MATH2801").countsOf("MATH2901"), COUNTS.clash);
});

test("the cap on Level 1 courses", () => {
  const { units, most, isOver } = fit("3521", "ACCTA1", "INFSA2").levelOne;
  assert.deepEqual([units, most, isOver], [78, 72, true]);
  assert.equal(fit("3521", "ACCTA1", "FINSA2").levelOne.isOver, false);
  assert.equal(fit("3543", "INFSA1", "MGMTJ2").levelOne.isTight, true, "with general education");
  assert.equal(fit("3566", "PHYSC1", "MGMTJ2").levelOne, null, "each half has its own cap");
});

test("COMP6441 can't be general education in a single degree", () => {
  // Both fill every elective, then one course from outside the Business School.
  const outside = fit("3502", "INFSA1 FINSA1", "INFSG2");
  const { room, added } = outside;
  assert.ok(added.some(({ code }) => code === "COMP6441"));
  assert.equal(outside.over, Math.max(0, added.length * 6 - Math.max(0, room.free)));
  const general = fit("3502", "INFSA1 FINSA1", "COMMI2");
  assert.ok(general.over < Math.max(0, general.added.length * 6 - Math.max(0, general.room.free)));
});

test("what has been chosen from a minor's boxes counts once, within its limits", () => {
  const countIn = (degree, minor, chosen) => {
    const source = collectRequirements(data, { degree, majors: [minor] }).sources.find(
      ({ code }) => code === minor,
    );
    return [...countChosen(source, (code) => split(chosen).includes(code))]
      .filter(([{ kind }]) => kind !== "core")
      .map(([, count]) => count);
  };
  assert.deepEqual(countIn("3502", "FINSA2", "FINS3645 FINS3646"), [1], "one fintech course");
  assert.deepEqual(countIn("3502", "MARKA2", "MARK2052 MARK2053"), [1], "one at Level 3");
  assert.deepEqual(countIn("3502", "MARKA2", "MARK2052 MARK3054"), [2]);
  assert.deepEqual(countIn("3543", "MATHD2", "MATH3811"), [0, 0, 1, 0], "in two lists, used once");
});

test("a minor's boxes can be copied as Mermaid code", () => {
  const { choiceBoxes, listed } = collectRequirements(data, { degree: "3502", majors: ["FINSA2"] });
  const catalogue = createCatalogue({ courses, alsoOffered: [] });
  const contents = { courses: listed, lists: [], arrows: [], choiceBoxes };
  const code = writeForCopying(contents, catalogue, { black: "#000", white: "#fff" });
  assert.match(code, /PICK\d{4}\["Finance minor<br\/>pick 2 or more of 28<br\/>FINS/);
});
