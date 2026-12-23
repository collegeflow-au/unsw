// Fills the groups of a major, minor or degree with courses. Each course fills one place, and each
// group gets as many as the Handbook asks for.
import { sendCheapest } from "./cheapest-flow.js";
import { UNITS_PER_COURSE } from "./combination-rules.js";

const inCourses = (units) => Number(units) / UNITS_PER_COURSE;

// "12", "6 or more", "up to 12" or "6 to 18" UOC, as the least and most courses to take.
export function readRange({ kind, units, codes }) {
  if (kind === "core") return { least: codes.length, most: codes.length };
  const [first = "0", second] = units.match(/\d+/g) ?? [];
  if (units.startsWith("up to")) return { least: 0, most: inCourses(first) };
  if (units.endsWith("or more")) return { least: inCourses(first), most: codes.length };
  return { least: inCourses(first), most: inCourses(second ?? first) };
}

// How many courses the groups need altogether. `units` is the size of the whole major or minor,
// which can be more than its groups' least amounts.
function countPlaces(groups, units) {
  const ranges = groups.map(readRange);
  const least = ranges.reduce((sum, range) => sum + range.least, 0);
  const isOpen = ranges.some((range) => range.most > range.least);
  const spare = isOpen && units ? Math.max(0, inCourses(units) - least) : 0;
  return { least, spare };
}

function writeGroupEdges(group, at, add) {
  const { least, most } = readRange(group);
  const { leastOf = [], mostOf = [] } = group;
  const options = `options ${at}`;
  const reserved = leastOf.reduce((sum, limit) => sum + inCourses(limit.units), 0);
  add("start", options, least - reserved);
  add("spare", options, most - least);
  leastOf.forEach(({ units, codes }, number) => {
    const node = `least ${at} ${number}`;
    add("start", node, inCourses(units));
    for (const code of codes) if (group.codes.includes(code)) add(node, code, 1);
  });
  mostOf.forEach(({ units }, number) => add(options, `most ${at} ${number}`, inCourses(units)));
  for (const code of group.codes) {
    const number = mostOf.findIndex(({ codes }) => codes.includes(code));
    add(number < 0 ? options : `most ${at} ${number}`, code, 1);
  }
}

// `placesFor(code)` gives where a course may count: [{ id, cost, ...}]. Each place takes one course,
// and the cheapest are used first. Places with `isLimited` share the `limit`.
// Gives { picks: [{ code, group, place }], missing }.
export function assignCourses(groups, { units, placesFor, limit = Infinity }) {
  const edges = [];
  const add = (from, to, capacity, cost = 0) => edges.push({ from, to, capacity, cost });
  const { least, spare } = countPlaces(groups, units);
  add("start", "spare", spare);
  groups.forEach((group, at) => writeGroupEdges(group, at, add));
  const places = new Map();
  for (const code of new Set(groups.flatMap(({ codes }) => codes))) {
    add(code, `once ${code}`, 1);
    for (const place of placesFor(code)) {
      add(`once ${code}`, place.id, 1, place.cost);
      places.set(place.id, place);
    }
  }
  add("limited", "end", limit);
  for (const { id, isLimited } of places.values()) add(id, isLimited ? "limited" : "end", 1);

  const total = least + spare;
  const { sent, flows } = sendCheapest(edges, total, { source: "start", sink: "end" });
  const used = edges.filter((_, index) => flows[index] > 0);
  const picks = used
    .filter(({ to }) => places.has(to))
    .map(({ from, to }) => {
      const code = from.slice("once ".length);
      const cameFrom = used.find((edge) => edge.to === code).from;
      return { code, place: places.get(to), group: groups[Number(cameFrom.split(" ")[1])] };
    });
  return { picks, missing: total - sent };
}
