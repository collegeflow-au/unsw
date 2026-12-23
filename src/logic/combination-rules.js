// UNSW's rules for combining degrees and majors, applied to what each of them asks for. The rules
// are in src/degrees/combinations.txt, and README.md says what each kind does.
import { isMinor, kindOf } from "./major-choice.js";

export const UNITS_PER_COURSE = 6;

// "6 to 18" UOC as "1 to 3" courses.
export const countInCourses = (units) =>
  units.replace(/\d+/g, (number) => Number(number) / UNITS_PER_COURSE);

// Groups only the side panel shows, such as "one work experience course" from a long list.
export const isDrawnGroup = ({ kind }) => kind !== "list";

export const ANY = "*"; // any course, or any minor

function findRulesFor(rules, { degree, programs, majors }) {
  const chosen = new Set([`degree:${degree}`, ...programs, ...majors]);
  const countChosen = (codes) => codes.filter((code) => chosen.has(code)).length;
  return rules.filter(
    ({ when, sources }) =>
      when.every(({ least, codes }) => countChosen(codes) >= least) &&
      (!sources || sources.includes(ANY) || countChosen(sources) > 0),
  );
}

// Takes courses out of a group. Only a core group's units change, since the others are a choice.
function takeOut(group, courses) {
  const codes = group.codes.filter((code) => !courses.includes(code));
  const taken = group.codes.length - codes.length;
  const units =
    group.kind === "core" ? String(Number(group.units) - taken * UNITS_PER_COURSE) : group.units;
  return { ...group, units, codes };
}

const hasCourses = ({ codes }) => codes.length > 0;

// Puts other courses in the place of one. They stand in for a whole "pick one" group.
function putInPlace(groups, course, others, needsAll) {
  const isAffected = (group) => isDrawnGroup(group) && group.codes.includes(course);
  if (!groups.some(isAffected)) return groups;
  const count = needsAll ? others.length : 1;
  return [
    ...groups.flatMap((group) => {
      if (!isAffected(group)) return [group];
      return group.kind === "pick" ? [] : [takeOut(group, [course])].filter(hasCourses);
    }),
    {
      kind: count === others.length ? "core" : "pick",
      units: String(count * UNITS_PER_COURSE),
      name: `In place of ${course}`,
      codes: others,
      words: "",
      replaces: course,
    },
  ];
}

// The courses that other parts of the degree make compulsory, or nearly so.
const compulsoryElsewhere = (sources, code) =>
  new Set(
    sources
      // A minor is chosen on top, so it never changes what the degree and majors ask for.
      .filter((source) => source.code !== code && !isMinor(source.code))
      .flatMap(({ groups }) => groups.filter(({ kind }) => kind === "core" || kind === "pick"))
      .flatMap(({ codes }) => codes),
  );

function applyRule(source, rule, allSources) {
  const { kind, courses } = rule;
  if (kind === "drop")
    return { ...source, groups: source.groups.map((g) => takeOut(g, courses)).filter(hasCourses) };
  const elsewhere = compulsoryElsewhere(allSources, source.code);
  const others =
    kind === "covers" ? rule.others.filter((code) => elsewhere.has(code)) : rule.others;
  if (!others.length) return source;
  return { ...source, groups: putInPlace(source.groups, courses[0], others, rule.needsAllOthers) };
}

// The rules' courses that count in place of another one that the degree or a major lists. They all
// can, whichever of them the majors go on to ask for: see stand-ins.js.
const findStandIns = (sources, rules) =>
  rules
    .filter(({ kind }) => kind === "swap" || kind === "covers")
    .filter((rule) =>
      sources.some(
        ({ code, groups }) =>
          rule.sources.includes(code) &&
          groups.some((group) => isDrawnGroup(group) && group.codes.includes(rule.courses[0])),
      ),
    )
    .map(({ courses, others, needsAllOthers }) => ({
      course: courses[0],
      others,
      needsAll: Boolean(needsAllOthers),
    }));

// Gives the sources with their groups changed by the rules about courses that aren't needed or that
// stand in for others.
function applyRules(sources, rules) {
  const changing = rules.filter(({ kind }) => ["drop", "swap", "covers"].includes(kind));
  return sources.map((source) =>
    changing
      .filter((rule) => rule.sources.includes(source.code))
      .reduce((changed, rule) => applyRule(changed, rule, sources), source),
  );
}

// Where a rule took a compulsory course out of a minor, its one open list has to make up the UOC.
function fillMinor(source) {
  const isOpen = ({ units }) => /or more$/.test(units);
  if (!isMinor(source.code) || source.groups.filter(isOpen).length !== 1) return source;
  const others = source.groups.filter((group) => !isOpen(group));
  if (others.some(({ units }) => !/^\d+$/.test(units))) return source;
  const rest = Number(source.units) - others.reduce((sum, { units }) => sum + Number(units), 0);
  return {
    ...source,
    groups: source.groups.map((group) =>
      isOpen(group) ? { ...group, units: `${rest} or more` } : group,
    ),
  };
}

// A degree that is only an honours year has nothing else to show, so its courses need no button.
const HONOURS_YEAR_UNITS = 48;
const showHonours = (source) => ({
  ...source,
  groups: source.groups.map((group) => ({ ...group, isHonours: false })),
});

// The degree's programs and the chosen majors and minors, each with its groups of courses after
// UNSW's rules for this combination, those rules, and the courses that can stand in for others. A
// major has the `program` it is chosen in and its `kind`: see KINDS in major-choice.js. `isNeeded`
// is for a minor that the degree asks for.
export function combineSources(data, { degree, majors }) {
  const { programs, choices } = data.degrees[degree];
  const placeOf = (major) => {
    const choice = choices.find((one) => one.majors.includes(major));
    if (!choice) return {};
    const { program, orSecondFrom } = choice;
    return { program, kind: kindOf(choice), isNeeded: Boolean(orSecondFrom) };
  };
  const rules = findRulesFor(data.rules, { degree, programs, majors });
  const isHonoursOnly = data.degrees[degree].units <= HONOURS_YEAR_UNITS;
  const sources = [
    ...programs.map((code) => ({ code, isMajor: false, ...data.programs[code] })),
    ...majors.map((code) => ({
      code,
      isMajor: true,
      ...placeOf(code),
      ...data.majors[code],
    })),
  ].map((source) => (isHonoursOnly ? showHonours(source) : source));
  return {
    sources: applyRules(sources, rules).map(fillMinor),
    rules,
    standIns: findStandIns(sources, rules),
  };
}

// Courses that two of the rule's majors both list.
function findShared(sources, { when }) {
  const majors = sources.filter(({ code }) =>
    when.some(({ least, codes }) => least > 1 && codes.includes(code)),
  );
  const listsOf = majors.map(
    ({ groups }) => new Set(groups.filter(isDrawnGroup).flatMap(({ codes }) => codes)),
  );
  const all = new Set(listsOf.flatMap((codes) => [...codes]));
  return [...all].filter((code) => listsOf.filter((codes) => codes.has(code)).length > 1);
}

// Gives { ruleTags, notes }: a Map from course to the tag a rule puts on it, and the words to show
// in the side panel. The first rule about a course wins.
export function describeRules(sources, rules) {
  const ruleTags = new Map();
  const notes = [];
  for (const rule of rules) {
    if (rule.tag) {
      const shared = rule.kind === "shared" ? findShared(sources, rule) : null;
      const codes = rule.courses[0] === ANY ? shared : rule.courses;
      const tagged = codes.filter(
        (code) => !ruleTags.has(code) && (!shared || shared.includes(code)),
      );
      if (!tagged.length) continue;
      for (const code of tagged) ruleTags.set(code, rule.tag);
    }
    if (rule.words && !notes.includes(rule.words)) notes.push(rule.words);
  }
  return { ruleTags, notes };
}
