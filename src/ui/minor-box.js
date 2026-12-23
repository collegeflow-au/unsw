// What a minor's box on the chart says, and which of its options a click can choose.
import { countChosen } from "../logic/choice-boxes.js";
import { countInCourses } from "../logic/combination-rules.js";
import { readRange } from "../logic/course-assignment.js";
import { COUNTS } from "../logic/minor-fit.js";
import { fitOf } from "./minor-fits.js";
import { markOn } from "./saved-marks.js";
import { currentRequirements } from "./view.js";

// How each option counts, and the ones that help most first.
export const OPTION_MARKS = {
  [COUNTS.already]: "✓",
  [COUNTS.choice]: "2×",
  [COUNTS.extra]: "+",
  [COUNTS.clash]: "✕",
};
const ORDER = Object.keys(OPTION_MARKS);

const writeLimits = ({ leastOf = [], mostOf = [] }) => [
  ...leastOf.map(({ units, words }) => `at least ${countInCourses(units)} ${words}`),
  ...mostOf.map(({ units, words }) => `at most ${countInCourses(units)} ${words}`),
];

// Gives { lines, options }. The lines say what to pick, its limits, and how far along it is.
export function describeBox({ source, group, codes, heading }) {
  const { countsOf } = fitOf(source.code);
  const isAlready = (code) => countsOf(code) === COUNTS.already;
  const count = countChosen(source, (code) => isAlready(code) || Boolean(markOn(code))).get(group);
  const isDone = count >= Math.max(1, readRange(group).least);
  const options = codes
    .map((code) => ({ code, counts: countsOf(code) }))
    .sort((a, b) => ORDER.indexOf(a.counts) - ORDER.indexOf(b.counts))
    .map(({ code, counts }) => `${OPTION_MARKS[counts]} ${code}`);
  return {
    lines: [
      ...heading,
      ...writeLimits(group),
      ...(count ? [`${isDone ? "✓ " : ""}${count} so far`] : []),
    ],
    options,
  };
}

// Can a click choose this option, or take it off again? One that already counts, or that is under
// way or completed, opens its details instead.
export function isOpenOption(box, code) {
  const choice = currentRequirements().choiceBoxes.get(box);
  if (!choice?.codes.includes(code)) return false;
  const isUntaken = !markOn(code) || markOn(code) === "plan";
  return isUntaken && fitOf(choice.source.code).countsOf(code) !== COUNTS.already;
}
