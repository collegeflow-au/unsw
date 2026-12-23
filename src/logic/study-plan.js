// The fewest courses that meet a degree and its majors, and the elective room they leave. A minor is
// then measured against it: see minor-fit.js.
import { ANY, UNITS_PER_COURSE } from "./combination-rules.js";
import { assignCourses, readRange } from "./course-assignment.js";
import { isInFaculty } from "./faculties.js";
import { levelOf } from "./levels.js";
import { isMinor } from "./major-choice.js";

const SLIGHTLY = 0.001; // enough to choose between courses that cost the same
const GENERAL_EDUCATION_UNITS = 12; // in a single degree with room for it. Double degrees have none.

const isFixed = ({ kind, codes }) => kind === "core" || (kind === "pick" && codes.length === 1);

// Each list is a rule of its own, such as "one work experience course", which a course that also
// counts for something else can meet.
function splitIntoParts(source) {
  const lists = source.groups.filter(({ kind }) => kind === "list");
  const others = source.groups.filter(({ kind }) => kind !== "list");
  const units = source.isMajor ? source.units : "";
  return [
    { source, units, groups: others.filter(({ isHonours }) => !isHonours) },
    { source, units: "", groups: others.filter(({ isHonours }) => isHonours) },
    ...lists.map((list) => ({ source, units: "", groups: [list] })),
  ].filter(({ groups }) => groups.length);
}

// How many courses two majors may share, where UNSW gives a number. Some limits are only on courses
// of one level, such as `code`'s.
const mostShared = (rules, first, second, code) =>
  Math.min(
    ...rules
      .filter(({ kind, level }) => kind === "overlap" && (!level || level === levelOf(code)))
      .filter(({ when }) =>
        when.some(
          ({ least, codes }) =>
            least > 1 && codes.includes(first.code) && codes.includes(second.code),
        ),
      )
      .map(({ most }) => most),
    Infinity,
  );

// Some courses are listed so that they can count to two majors, whatever the limit.
const alwaysShared = (rules) =>
  new Set(rules.filter(({ kind }) => kind === "both").flatMap(({ courses }) => courses));

// What each program needs on top, in UOC, for courses that can't count towards two of its majors.
function measureUnshareable(sources, rules, courses) {
  const exempt = alwaysShared(rules);
  const shareable = [...courses].filter(([code]) => !exempt.has(code));
  const isUsedBy = ({ uses }, major) => uses.some(({ source }) => source === major);
  const majors = sources.filter(({ isMajor }) => isMajor);
  const extra = new Map();
  majors.forEach((first, at) => {
    for (const second of majors.slice(at + 1)) {
      // Courses with the same limit count towards it together.
      const counts = new Map();
      for (const [code, course] of shareable) {
        const most = mostShared(rules, first, second, code);
        if (isUsedBy(course, first) && isUsedBy(course, second))
          counts.set(most, (counts.get(most) ?? 0) + 1);
      }
      for (const [most, count] of counts)
        addTo(extra, first.program, Math.max(0, count - most) * UNITS_PER_COURSE);
    }
  });
  return extra;
}

const addTo = (sums, key, amount) => sums.set(key, (sums.get(key) ?? 0) + amount);

// A course of another size, or one taken several times, can't be counted as a 6 UOC choice. Gives
// the group with only the courses that can, or null when they don't fill it.
function keepCountable(group, unitsOf) {
  if (isFixed(group)) return group;
  const codes = group.codes.filter((code) => unitsOf(code) === UNITS_PER_COURSE);
  if (codes.length === group.codes.length) return group;
  return codes.length >= readRange(group).least && codes.length ? { ...group, codes } : null;
}

// The UOC a group asks for beyond its courses, such as an honours project taken three times.
function measureRepeats(group, countable, unitsOf) {
  const [least = 0] = (group.units.match(/\d+/g) ?? []).map(Number);
  if (!countable) return group.units.startsWith("up to") ? 0 : least;
  if (group.kind !== "core") return 0;
  return Math.max(0, least - group.codes.reduce((sum, code) => sum + unitsOf(code), 0));
}

// The courses and extra units of the parts that leave no choice, and what is left to choose.
function takeFixed(parts, { unitsOf, use }) {
  const extra = new Map();
  const open = parts.map(({ source, groups, units }) => {
    let repeated = 0;
    const countable = groups.flatMap((group) => {
      const kept = keepCountable(group, unitsOf);
      const more = measureRepeats(group, kept, unitsOf);
      addTo(extra, source.program ?? source.code, more);
      repeated += more;
      return kept ? [kept] : [];
    });
    return { source, units: units && String(Number(units) - repeated), groups: countable };
  });
  for (const { source, groups } of open)
    for (const group of groups.filter(isFixed))
      for (const code of group.codes) use(code, source, group);
  return { extra, open };
}

// Fills the groups with the cheapest courses, without two that give no credit together where
// another one would do.
function pickApart(groups, { units, costOfTaking, exclusions }) {
  const avoided = new Set();
  const placesFor = (code) => [
    { id: `to ${code}`, cost: costOfTaking(code) + (avoided.has(code) ? 1 : 0) },
  ];
  for (;;) {
    const { picks } = assignCourses(groups, { units, placesFor });
    const codes = picks.map(({ code }) => code);
    const spare = picks.filter(
      ({ code, group }) =>
        !isFixed(group) &&
        !avoided.has(code) &&
        (exclusions[code] ?? []).some((other) => codes.includes(other)),
    );
    if (!spare.length) return picks;
    avoided.add(spare.at(-1).code);
  }
}

// Gives { courses, extra }. `preferred` courses win among equals.
//   courses: a Map from code to { isFixed, uses: [{ source, group }] }. A course that isn't fixed is
//     one way to fill a choice
//   extra: a Map from program to the UOC it needs besides those courses
export function planCourses(sources, rules, { unitsOf, exclusions = {}, preferred = new Set() }) {
  const courses = new Map();
  const use = (code, source, group) => {
    if (!courses.has(code)) courses.set(code, { isFixed: false, uses: [] });
    const course = courses.get(code);
    course.uses.push({ source, group });
    course.isFixed ||= isFixed(group);
  };
  // The majors first: a degree's own lists can often be met with a major's courses.
  const all = [true, false].flatMap((wantsMajors) =>
    sources.filter(({ isMajor }) => isMajor === wantsMajors).flatMap(splitIntoParts),
  );
  const { extra, open: parts } = takeFixed(all, { unitsOf, use });

  const exempt = alwaysShared(rules);
  const isFree = (code, source) =>
    courses.has(code) &&
    (exempt.has(code) ||
      courses
        .get(code)
        .uses.every((other) => mostShared(rules, other.source, source, code) === Infinity));
  const isRuledOut = (code) => (exclusions[code] ?? []).some((other) => courses.has(other));

  parts.forEach(({ source, groups, units }, at) => {
    const later = new Set(
      parts.slice(at + 1).flatMap((part) => part.groups.flatMap(({ codes }) => codes)),
    );
    const own = new Set(groups.filter(isFixed).flatMap(({ codes }) => codes));
    const costOfTaking = (code) => {
      if (own.has(code) || isFree(code, source)) return 0;
      const isWanted = (codes) => (codes.has(code) ? SLIGHTLY : 0);
      // Two that give no credit together: only where there is nothing else. A course of the degree's
      // own faculty also counts towards the units of that half.
      const isOwn = isInFaculty(source.program ?? source.code, code) ? SLIGHTLY / 2 : 0;
      return 1 + (isRuledOut(code) ? 1 : 0) - isWanted(later) - isWanted(preferred) - isOwn;
    };
    for (const { code, group } of pickApart(groups, { units, costOfTaking, exclusions }))
      if (!isFixed(group)) use(code, source, group);
  });
  for (const [program, units] of measureUnshareable(sources, rules, courses))
    addTo(extra, program, units);
  return { courses, extra };
}

// Where a new course can go: { halves: [{ program, units }], free, generalEducation }, and how much
// is `required` before any minor. Each half of a degree has its own units to reach, so what its
// courses leave over is electives of its faculty.
export function measureRoom(degree, sources, { courses, extra }, { unitsOf, rules }) {
  const reserved = rules
    .filter(({ kind }) => kind === "reserve")
    .reduce((sum, { units }) => sum + units, 0);
  const countsOwnFaculty = rules.some(({ kind }) => kind === "faculty");
  const sumUnits = (some) => some.reduce((units, [code]) => units + unitsOf(code), 0);
  const programs = sources.filter(({ isMajor }) => !isMajor);

  const halves = programs.map((program) => {
    const isOwnUse = ({ source }) =>
      source === program || (source.program === program.code && !isMinor(source.code));
    const belongs = ([code, { uses }]) =>
      isInFaculty(program.code, code) || (!countsOwnFaculty && uses.some(isOwnUse));
    const taken = sumUnits([...courses].filter(belongs));
    const units = Number(program.units) - reserved - taken - (extra.get(program.code) ?? 0);
    return { program: program.code, units: Math.max(0, units) };
  });

  const generalEducation =
    programs.length === 1
      ? Math.min(GENERAL_EDUCATION_UNITS, degree.units - Number(programs[0].units))
      : 0;
  const electives = halves.reduce((sum, { units }) => sum + units, 0);
  const extraUnits = [...extra.values()].reduce((sum, units) => sum + units, 0);
  // Some electives of one half can be courses of the other, by the Handbook's own word.
  const credited = rules
    .filter(({ kind }) => kind === "credit")
    .reduce((sum, { units }) => sum + units, 0);
  const required = sumUnits([...courses]) + extraUnits + reserved + electives - credited;
  return { halves, generalEducation, free: degree.units - generalEducation - required, required };
}

// Puts new courses where there is room for them: electives of their own faculty first, then free
// electives, then general education for a course from outside the degree's faculties. Gives the UOC
// that don't fit anywhere. A minor that is part of one half counts towards it whatever its faculty,
// and one that the Handbook keeps apart from the degree's own part can only use the electives.
export function findOverflow(room, codes, { unitsOf, rules, minor }) {
  const barred = new Set(
    rules.filter(({ kind }) => kind === "outside").flatMap(({ courses }) => courses),
  );
  const isKeptApart = rules.some(
    ({ kind, sources }) => kind === "separate" && sources.includes(ANY),
  );
  const halves = isKeptApart ? [] : room.halves.map((half) => ({ ...half }));
  const isPartOf = (program) => minor.isNeeded && minor.program === program;
  let { free, generalEducation } = room;
  for (const code of codes) {
    let units = unitsOf(code);
    const own = halves.filter(({ program }) => isPartOf(program) || isInFaculty(program, code));
    for (const half of own) {
      const used = Math.min(units, half.units);
      half.units -= used;
      units -= used;
    }
    const isGeneral = !own.length && !barred.has(code);
    const general = isGeneral ? Math.min(units, generalEducation) : 0;
    // General education has room only for courses from outside, so they use it up first.
    generalEducation -= general;
    free -= units - general;
  }
  return Math.max(0, -free);
}
