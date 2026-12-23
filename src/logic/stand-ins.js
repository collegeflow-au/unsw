// Courses that count in place of another one in the chosen degree, such as MATH1231 for ECON1203.
// A stand-in is { course, others, needsAll }: any of the others will do, or all of them together.
//
// UNSW's pages say what a stand-in counts for in the degree. Whether it also opens the later courses
// that ask for the replaced one is on each course's own page. Where that page leaves it out, it is
// added to the choice with the mark "ask", as in "MATH1231 (ask)".
import { PROGRESS, codeOf, codesIn, progressTowards } from "./expressions.js";

const ASK = "ask";
const askFor = (code) => `${code}:${ASK}`;

// Each stand-in's code, with what it can replace: Map { "MATH1231" => ["ECON1203"] }.
export function listReplaced(standIns) {
  const replaced = new Map();
  for (const { course, others } of standIns)
    for (const code of others)
      replaced.set(code, [...new Set([...(replaced.get(code) ?? []), course])]);
  return replaced;
}

// The courses there is no choice about.
export const listCompulsory = (sources) =>
  sources.flatMap(({ groups }) =>
    groups.filter(({ kind }) => kind === "core").flatMap(({ codes }) => codes),
  );

// Gives a function that adds the stand-ins to a condition. It leaves alone any choice that the
// courses you have to take settle already, whichever one you pick where there is a pick.
export function createWidener(standIns, sources) {
  const marksFor = (codes) => Object.fromEntries(codes.map((code) => [code, true]));
  const compulsory = listCompulsory(sources);
  const picks = sources.flatMap(({ groups }) => groups.filter(({ kind }) => kind === "pick"));
  const meets = (expression, codes) =>
    progressTowards(expression, marksFor(codes)) === PROGRESS.met;
  const isSettled = (expression) =>
    meets(expression, compulsory) ||
    picks.some(({ codes }) => codes.every((code) => meets(expression, [...compulsory, code])));

  const waysInPlaceOf = (code) =>
    standIns
      .filter(({ course }) => course === code)
      .flatMap(({ others, needsAll }) =>
        needsAll ? [{ all: others.map(askFor) }] : others.map(askFor),
      );

  // What to add to a choice between `options`, without what it lists already.
  function findMissing(options) {
    const listed = new Set(options.flatMap((option) => [...codesIn(option)]));
    const added = new Map();
    for (const option of options.filter((one) => typeof one === "string"))
      for (const way of waysInPlaceOf(codeOf(option)))
        if (![...codesIn(way)].every((code) => listed.has(code)))
          added.set(JSON.stringify(way), way);
    return [...added.values()];
  }

  function widen(expression) {
    if (!expression || expression.condition) return expression;
    if (isSettled(expression)) return expression;
    if (expression.all) return { all: expression.all.map(widen) };
    const options = expression.any ?? [expression];
    const missing = findMissing(options);
    const kept = options.map((option) => (typeof option === "string" ? option : widen(option)));
    if (!expression.any && !missing.length) return expression;
    return { any: [...kept, ...missing] };
  }
  return widen;
}

// Does the condition name a course that may not count, so that the page should say so?
export const needsAsking = (expression) => JSON.stringify(expression ?? "").includes(`:${ASK}"`);
