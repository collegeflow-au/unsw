// Every minor in every degree with every major. That is thousands of charts, so the test files
// called every-minor-1 and so on each take a share, and run at the same time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readRange } from "../../src/logic/course-assignment.js";
import { findMajors } from "../../src/logic/degree-search.js";
import { levelOf } from "../../src/logic/levels.js";
import { KINDS, isMinor } from "../../src/logic/major-choice.js";
import { fitMinor } from "../../src/logic/minor-fit.js";
import { collectRequirements } from "../../src/logic/requirements.js";
import { courses, data } from "./page-data.js";

const COMMERCE = ["3502", "3554", "3558"];

// Every degree with no major and with each of its majors, as { code, degree, majors }. `part` of
// `parts` takes a share of them.
function listChoices({ part, parts }) {
  return Object.entries(data.degrees)
    .flatMap(([code, degree]) => {
      const majors = [...new Set(degree.choices.flatMap((choice) => choice.majors))].filter(
        (major) => !isMinor(major),
      );
      const all = [[], ...majors.map((major) => [major])];
      return all.map((chosen) => ({ code, degree, majors: chosen }));
    })
    .filter((_, index) => index % parts === part - 1);
}

const listMinors = ({ code, degree, majors }) =>
  degree.programs
    .flatMap((program) =>
      findMajors(data, { degree: code, program, chosen: majors, kind: KINDS.minor }, ""),
    )
    .flatMap((list) => list.majors.map((minor) => minor.code));

function checkOthersUnchanged(share) {
  const listOwn = (code, majors) =>
    collectRequirements(data, { degree: code, majors })
      .sources.filter((source) => !isMinor(source.code))
      .flatMap(({ groups }) => groups.flatMap(({ codes }) => codes));
  for (const choice of listChoices(share)) {
    const before = listOwn(choice.code, choice.majors);
    for (const minor of listMinors(choice)) {
      // The one exception is the Handbook's own: see Business Analytics with Information Systems.
      const dropped = minor === "INFSA2" && choice.majors.includes("COMMJ1") ? ["COMM2822"] : [];
      assert.deepEqual(
        listOwn(choice.code, [...choice.majors, minor]),
        before.filter((code) => !dropped.includes(code)),
        `${choice.code} ${choice.majors} ${minor}`,
      );
    }
  }
}

function checkPicks({ minor, picks, missing, clashes }, name) {
  assert.equal(missing, 0, `${name} can't be completed`);
  const codes = picks.map(({ code }) => code);
  assert.equal(new Set(codes).size, codes.length, `${name} uses a course twice`);
  assert.equal(codes.length * 6, Number(minor.units), `${name} has the wrong UOC`);
  for (const group of minor.groups) {
    const own = picks.filter((pick) => pick.group === group).map(({ code }) => code);
    const { least, most } = readRange(group);
    assert.ok(own.length >= least && own.length <= most, `${name}: ${group.name}`);
    const countIn = (limit) => own.filter((code) => limit.codes.includes(code)).length * 6;
    for (const limit of group.leastOf ?? [])
      assert.ok(countIn(limit) >= Number(limit.units), `${name}: too few ${limit.words}`);
    for (const limit of group.mostOf ?? [])
      assert.ok(countIn(limit) <= Number(limit.units), `${name}: too many ${limit.words}`);
  }
  // Commerce asks a minor for 18 UOC at Level 2 and 3. The Handbook's own Information Systems minor
  // has 12, and Commerce lists it all the same.
  const higher = codes.filter((code) => levelOf(code) > 1).length * 6;
  const isInCommerce = COMMERCE.includes(minor.program);
  if (isInCommerce) assert.ok(higher >= (minor.code === "INFSA2" ? 12 : 18), `${name}: levels`);
  const pairs = codes.filter((code) => data.exclusions[code]?.some((one) => codes.includes(one)));
  assert.deepEqual(pairs, [], `${name} has courses that rule each other out`);
  assert.ok(clashes.every((pair) => pair.includes(" and ")));
}

function checkEveryFit(share) {
  let count = 0;
  for (const { code, degree, majors } of listChoices(share))
    for (const minor of listMinors({ code, degree, majors })) {
      const fit = fitMinor(data, { degree: code, majors, minor, marked: [], courses });
      checkPicks(fit, `${code} ${majors} ${minor}`);
      count += 1;
    }
  assert.ok(count > 9000 / share.parts, `only ${count} combinations`);
}

export function testEveryMinor(share) {
  const name = `part ${share.part} of ${share.parts}`;
  test(`a minor never changes what the degree and majors ask for, ${name}`, () =>
    checkOthersUnchanged(share));
  test(`every minor can be completed within its rules, with every major, ${name}`, () =>
    checkEveryFit(share));
}
