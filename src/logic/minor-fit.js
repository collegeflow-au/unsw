// How well a minor fits a degree and its majors: which of its courses already count, which can fill
// an elective that has to be taken anyway, and how many are left to add.
import { ANY, UNITS_PER_COURSE, combineSources } from "./combination-rules.js";
import { assignCourses } from "./course-assignment.js";
import { PROGRESS, progressTowards } from "./expressions.js";
import { levelOf } from "./levels.js";
import { isMinor } from "./major-choice.js";
import { findOverflow, measureRoom, planCourses } from "./study-plan.js";

// How a course that a minor lists would count.
export const COUNTS = {
  already: "already", // the degree or a major needs it anyway
  choice: "choice", // it can fill an elective that has to be taken anyway
  extra: "extra", // it is on top
  clash: "clash", // it is on top, and gives no credit alongside a course that is needed
};

const COSTS = { already: 0, choice: 0.0001, extra: 1, clash: 1.5 };
const MARKED = 0.00001; // the visitor's own courses come first among equals
const UNSHARED_UNITS = 18; // what a second minor needs of its own

// Is a use of a course, such as "Finance major: core", one that the minor's courses can't also
// count towards?
const readSeparate = (rules, minor) => {
  const kept = rules.filter(
    ({ kind, sources }) =>
      kind === "separate" && (sources.includes(minor) || sources.includes(ANY)),
  );
  return ({ source }) =>
    kept.some(({ from }) =>
      from === "majors" ? source.isMajor && !isMinor(source.code) : source.code === from,
    );
};

// Gives a function from a course to the places it could count in: see assignCourses.
function createPlaces(plan, { isSeparate, exclusions, marked }) {
  const all = [...plan.courses];
  const open = all.filter(([, course]) => !course.isFixed);
  const needed = new Set(all.filter(([, { isFixed }]) => isFixed).map(([code]) => code));
  for (const code of marked) needed.add(code);
  const isInMajor = ({ uses }) => uses.some(({ source }) => source.isMajor);

  // A course clashes with one that is needed, or with every way to make a choice such as "one of
  // MATH1131 and MATH1141".
  function findClashes(code) {
    const others = new Set(exclusions[code]);
    const isRuledOut = ([name, { uses }]) =>
      others.has(name) &&
      uses.some(
        ({ group }) => group.kind === "pick" && group.codes.every((one) => others.has(one)),
      );
    const blocked = open.filter(isRuledOut).map(([name]) => name);
    return [...new Set([...others].filter((other) => needed.has(other)).concat(blocked))];
  }

  function listPlaces(code) {
    const added = { id: `new ${code}`, counts: COUNTS.extra };
    const own = plan.courses.get(code);
    if (own?.isFixed)
      return own.uses.some(isSeparate)
        ? // The course is taken once, for the minor. The major gets another one in its place.
          [{ ...added, isSwapped: true }]
        : [{ id: `own ${code}`, counts: COUNTS.already, course: own, isLimited: isInMajor(own) }];
    const clashes = findClashes(code);
    if (clashes.length) return [{ ...added, counts: COUNTS.clash, clashes }];
    const choices = open.filter(
      ([, { uses }]) =>
        uses.every(({ group }) => group.codes.includes(code)) && !uses.some(isSeparate),
    );
    return [
      ...choices.map(([name, course]) => ({
        id: `choice ${name}`,
        counts: COUNTS.choice,
        course,
        isLimited: isInMajor(course),
      })),
      added,
    ];
  }

  return (code) =>
    listPlaces(code).map((place) => ({
      ...place,
      cost: COSTS[place.counts] - (marked.has(code) ? MARKED : 0),
    }));
}

// Fills the minor, without two courses that give no credit together. Where the cheapest way has
// such a pair, it tries without the one and without the other, and keeps the better.
function pickTogether(minor, exclusions, { placesFor, limit }) {
  const canGoWithout = ({ group, place }) =>
    group.kind !== "core" && place.counts !== COUNTS.already;
  const costOfPicks = ({ picks, missing }) =>
    missing * UNITS_PER_COURSE + picks.reduce((sum, { place }) => sum + place.cost, 0);

  function pickWithout(barred) {
    const open = (code) => (barred.includes(code) ? [] : placesFor(code));
    const { groups, units } = minor;
    const found = assignCourses(groups, { units, placesFor: open, limit });
    const { picks } = found;
    for (const pick of picks) {
      const other = picks.find(({ code }) => exclusions[pick.code]?.includes(code));
      const spare = other ? [pick, other].filter(canGoWithout) : [];
      if (!spare.length) continue;
      const tries = spare.map(({ code }) => pickWithout([...barred, code]));
      return tries.reduce((best, one) => (costOfPicks(one) < costOfPicks(best) ? one : best));
    }
    return found;
  }
  return pickWithout([]);
}

// Compulsory new courses whose own prerequisites nothing in the degree or the minor covers.
function findUnreachable(added, { sources, minor, courses }) {
  const codes = [...sources, minor].flatMap(({ groups }) => groups.flatMap((group) => group.codes));
  const marks = Object.fromEntries(codes.map((code) => [code, "plan"]));
  return added
    .filter(({ group }) => group.kind === "core")
    .map(({ code }) => code)
    .filter(
      (code) =>
        courses[code] && progressTowards(courses[code].prerequisites, marks) === PROGRESS.notYet,
    );
}

// UNSW caps the UOC of Level 1 courses in a degree. Gives null where there is no cap for the whole
// degree, as in the double degrees that cap each half on its own.
function measureLevelOne(plan, added, { rules, room, unitsOf }) {
  const rule = rules.find(({ kind }) => kind === "level-one");
  if (!rule) return null;
  const sumLevelOne = (codes) =>
    codes.filter((code) => levelOf(code) === 1).reduce((sum, code) => sum + unitsOf(code), 0);
  const before = sumLevelOne([...plan.courses.keys()]);
  const fresh = added.filter(({ place }) => !place.isSwapped).map(({ code }) => code);
  const units = before + sumLevelOne(fresh);
  const most = rule.units;
  const isRaised = units > before;
  return {
    units,
    most,
    isOver: isRaised && units > most,
    // General education usually counts as Level 1 too.
    isTight: isRaised && units <= most && units + room.generalEducation > most,
  };
}

function fitAgainst(plan, context) {
  const { data, degree, sources, minor, rules, marked, courses, isHeldBack, unitsOf } = context;
  const placesFor = createPlaces(plan, {
    isSeparate: readSeparate(rules, minor.code),
    exclusions: data.exclusions,
    marked,
  });
  const limit = isHeldBack ? (Number(minor.units) - UNSHARED_UNITS) / UNITS_PER_COURSE : Infinity;
  const { picks, missing } = pickTogether(minor, data.exclusions, { placesFor, limit });
  const added = picks.filter(({ place }) => [COUNTS.extra, COUNTS.clash].includes(place.counts));
  const room = measureRoom(data.degrees[degree], sources, plan, { unitsOf, rules });
  return {
    minor,
    picks,
    missing,
    added,
    room,
    isHeldBack: isHeldBack && picks.filter(({ place }) => place.isLimited).length === limit,
    over: findOverflow(
      room,
      added.map(({ code }) => code),
      { unitsOf, rules, minor },
    ),
    levelOne: measureLevelOne(plan, added, { rules, room, unitsOf }),
    clashes: added.flatMap(({ code, place }) =>
      (place.clashes ?? []).map((other) => `${other} and ${code}`),
    ),
    unreachable: findUnreachable(added, { sources, minor, courses }),
    countsOf: (code) => placesFor(code)[0].counts,
  };
}

const costOf = ({ added, room, missing }) =>
  added.length * UNITS_PER_COURSE + room.required + missing * 100;

// Plans the rest of the degree once, and gives a function that fits the minor to it, held back to
// 18 UOC of its own or not.
function prepareFit(data, { degree, majors, minor, marked, courses }) {
  const others = majors.filter((code) => code !== minor);
  const { sources: all, rules } = combineSources(data, { degree, majors: [...others, minor] });
  const own = all.at(-1);
  const sources = all.slice(0, -1);
  const { exclusions } = data;
  const unitsOf = (code) => courses[code]?.units ?? UNITS_PER_COURSE;
  const chosen = { data, degree, sources, minor: own, marked };
  // The degree's own choices can be made with the minor in mind or without. The better one counts.
  const wanted = new Set(own.groups.flatMap(({ codes }) => codes));
  const plans = [wanted, new Set()].map((preferred) =>
    planCourses(sources, rules, { unitsOf, exclusions, preferred }),
  );
  return (isHeldBack) => {
    const context = { ...chosen, rules, courses, isHeldBack, unitsOf };
    const [first, second] = plans.map((plan) => fitAgainst(plan, context));
    return costOf(second) < costOf(first) ? second : first;
  };
}

// How a minor fits, chosen already or not. `marked` is the courses the visitor has marked, and
// `courses` the page's courses, for their units and conditions. Gives, among others:
//   picks: [{ code, group, place }], one way to complete the minor with the least extra study
//   added: the picks that are on top of the degree and majors
//   over: the UOC beyond the degree's own
//   countsOf: a function that says how any course of the minor would count
export function fitMinor(data, { degree, majors, minor, marked = [], courses }) {
  const choice = { degree, minor, courses, marked: new Set(marked) };
  const chosen = [...majors.filter((code) => code !== minor), minor];
  const minors = chosen.filter(isMinor);
  const fits = minors.map((code) => ({
    code,
    fit: prepareFit(data, { ...choice, majors: chosen, minor: code }),
  }));
  const { fit } = fits.at(-1);
  if (minors.length === 1) return fit(false);
  // Every minor but one needs 18 UOC of its own. The one let off is the one that would lose most.
  const losses = fits.map((one) => ({
    code: one.code,
    loss: costOf(one.fit(true)) - costOf(one.fit(false)),
  }));
  losses.sort((a, b) => b.loss - a.loss || a.code.localeCompare(b.code));
  return fit(losses[0].code !== minor);
}
