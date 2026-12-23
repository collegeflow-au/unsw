// What the chosen degree and majors ask for: the courses they list, and the tags that say why each
// one is on the chart.
import { boxChoices, findMinorOnly } from "./choice-boxes.js";
import {
  combineSources,
  countInCourses,
  describeRules,
  isDrawnGroup,
} from "./combination-rules.js";
import { createWidener, listReplaced } from "./stand-ins.js";

export const NOTHING_CHOSEN = {
  sources: [],
  choiceBoxes: new Map(),
  listed: [],
  honours: [],
  tags: new Map(),
  minorOnly: new Set(),
  notes: [],
  standIns: [],
  widenCondition: (condition) => condition,
};

// "Core", "Pick 1 of 2" or "Elective".
function nameRole({ kind, units, codes }) {
  if (kind !== "pick") return kind === "core" ? "Core" : "Elective";
  return `Pick ${countInCourses(units)} of ${codes.length}`;
}

// Each course's roles, such as "Core" in both BEc and Physics: Map { code => Map { role => names } }.
function collectRoles(sources) {
  const roles = new Map();
  for (const { name, groups } of sources) {
    const seen = new Set(); // a course can be in two of a major's lists: the first says enough
    for (const group of groups.filter(isDrawnGroup))
      for (const code of group.codes) {
        if (seen.has(code)) continue;
        seen.add(code);
        if (!roles.has(code)) roles.set(code, new Map());
        const role = nameRole(group);
        roles.get(code).set(role, [...(roles.get(code).get(role) ?? []), name]);
      }
  }
  return roles;
}

// The names are left out when there is only one thing they could be about.
function writeTags(sources, { ruleTags, standIns }) {
  const tags = new Map();
  const replaced = listReplaced(standIns);
  const allRoles = collectRoles(sources);
  // A stand-in that nothing here asks for can still be on the chart, on the way to another course.
  for (const code of new Set([...allRoles.keys(), ...replaced.keys()])) {
    const roles = allRoles.get(code) ?? [];
    const texts = [];
    if (replaced.has(code)) texts.push(`In place of ${replaced.get(code).join(", ")}`);
    if (ruleTags.has(code)) texts.push(ruleTags.get(code));
    tags.set(code, [
      ...[...roles].map(([role, names]) => ({
        kind: role === "Elective" ? "elective" : "core",
        text: sources.length > 1 ? `${role}: ${names.join(", ")}` : role,
      })),
      ...texts.map((text) => ({ kind: "rule", text })),
    ]);
  }
  return tags;
}

// Gives { sources, choiceBoxes, listed, honours, tags, minorOnly, notes, standIns, widenCondition }. `marked` is the courses
// the visitor has marked: the options of a minor among them are drawn.
//   sources: the degree's programs and the chosen majors, each with its groups of courses. A major
//     has the `program` it is chosen in
//   choiceBoxes: a Map from id to a box with a minor's options: see choice-boxes.js
//   listed: the codes to draw, and the ids of those boxes
//   honours: the ones to add when the honours year shows
//   tags: a Map from code to [{ kind, text }]
//   minorOnly: what is on the chart only because of a minor
//   notes: what UNSW says about this combination, in words
//   standIns, widenCondition: the courses that can replace others, and what adds them to a course's
//     entry condition: see stand-ins.js
export function collectRequirements(data, { degree, majors, marked = [] }) {
  if (!degree) return NOTHING_CHOSEN;
  const { sources, rules, standIns } = combineSources(data, { degree, majors });
  const { drawn, choiceBoxes } = boxChoices(sources, marked);
  const groups = drawn.flatMap((source) => source.groups).filter(isDrawnGroup);
  const listCodes = (some) => [...new Set(some.flatMap(({ codes }) => codes))];
  const { ruleTags, notes } = describeRules(sources, rules);
  return {
    sources,
    choiceBoxes,
    listed: [...listCodes(groups.filter(({ isHonours }) => !isHonours)), ...choiceBoxes.keys()],
    honours: listCodes(groups.filter(({ isHonours }) => isHonours)),
    tags: writeTags(drawn, { ruleTags, standIns }),
    minorOnly: findMinorOnly(drawn, choiceBoxes),
    notes,
    standIns,
    widenCondition: createWidener(standIns, sources),
  };
}
