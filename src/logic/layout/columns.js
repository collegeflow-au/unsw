// Decides which column each box goes in. Courses are grouped by level, and by steps within a level
// when one course needs another at the same level. "Any 1 of" boxes get columns of their own just
// after the courses that feed them, so that several alternatives become one line early.
import { levelOf } from "../levels.js";

const MOST_PER_COLUMN = 26;

// Which boxes each box is fed by, and which it leads to. A list box is only ever fed by courses and
// only leads to courses, so the course on the other side of one is a single step further.
function linkBoxes(boxes, arrows) {
  const into = new Map();
  const outOf = new Map();
  for (const id of boxes.keys()) {
    into.set(id, []);
    outOf.set(id, []);
  }
  for (const { from, to } of arrows) {
    into.get(to).push(from);
    outOf.get(from).push(to);
  }
  const coursesAlong = (links) => (id) => [
    ...new Set(
      links.get(id).flatMap((next) => (boxes.get(next).isCourse ? [next] : links.get(next))),
    ),
  ];
  return {
    feedersOf: coursesAlong(into),
    followersOf: coursesAlong(outOf),
    // Unlike the other two, this also counts a list box that no course on the chart feeds.
    hasArrows: (id) => into.get(id).length > 0 || outOf.get(id).length > 0,
  };
}

// How many same-level courses come before each course, along the longest route.
function countSteps(courses, { feedersOf }) {
  const steps = new Map();
  function count(code, route) {
    if (steps.has(code)) return steps.get(code);
    if (route.has(code)) return 0; // two courses that need each other
    const longer = new Set(route).add(code);
    const earlier = feedersOf(code).filter(
      (other) => levelOf(other) === levelOf(code) && !longer.has(other),
    );
    const step = earlier.length ? 1 + Math.max(...earlier.map((other) => count(other, longer))) : 0;
    steps.set(code, step);
    return step;
  }
  courses.forEach((code) => count(code, new Set()));
  return steps;
}

// Moves courses as far right in their level as they can go, next to what needs them, so arrows
// stay short.
function settleSteps(courses, links) {
  const earliest = countSteps(courses, links);
  const lastStepIn = {};
  for (const code of courses)
    lastStepIn[levelOf(code)] = Math.max(lastStepIn[levelOf(code)] || 0, earliest.get(code));

  const settled = new Map();
  function settle(code, route) {
    if (settled.has(code)) return settled.get(code);
    const own = earliest.get(code);
    if (route.has(code)) return own;
    const longer = new Set(route).add(code);
    const followers = links.followersOf(code);
    const later = followers.filter(
      (other) =>
        levelOf(other) === levelOf(code) && !longer.has(other) && earliest.get(other) > own,
    );
    let step = own;
    if (later.length)
      step = Math.max(own, Math.min(...later.map((other) => settle(other, longer))) - 1);
    else if (!own && followers.some((other) => levelOf(other) > levelOf(code)))
      step = lastStepIn[levelOf(code)];
    settled.set(code, step);
    return step;
  }
  courses.forEach((code) => settle(code, new Set()));
  return settled;
}

// Courses in the order they are drawn: one group for each column, left to right. Courses with no
// arrows wait in the first group of their level, because they are placed underneath at the end.
function groupCourses(courses, links) {
  const { feedersOf, hasArrows } = links;
  const steps = settleSteps(courses, links);

  const groups = new Map();
  for (const code of courses) {
    const level = levelOf(code);
    const step = hasArrows(code) ? steps.get(code) : 0;
    const key = `${level} ${step}`;
    if (!groups.has(key)) groups.set(key, { level, step, linked: [], loose: [] });
    groups.get(key)[hasArrows(code) ? "linked" : "loose"].push(code);
  }

  const splitGroup = (group) => {
    const count = Math.ceil(group.linked.length / MOST_PER_COLUMN);
    if (count < 2) return [group];
    // Courses with the same prerequisites stay together.
    const sortKey = (code) => feedersOf(code).join() + code;
    const sorted = [...group.linked].sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
    const size = Math.ceil(sorted.length / count);
    return Array.from({ length: count }, (_, index) => ({
      ...group,
      linked: sorted.slice(index * size, (index + 1) * size),
      loose: index ? [] : group.loose,
    }));
  };

  return [...groups.values()]
    .sort((a, b) => a.level - b.level || a.step - b.step)
    .flatMap(splitGroup)
    .filter((group) => group.linked.length || group.loose.length);
}

// Which group each list box comes straight after. With arrows running into it, that is the last
// course that feeds it. Without them, it goes just before the first course it leads to, which can
// be before the first group of all (-1).
function groupBefore(list, groupOf, { feedersOf, followersOf }, showsAlternatives) {
  const feeders = showsAlternatives ? feedersOf(list) : [];
  return feeders.length
    ? Math.max(...feeders.map((code) => groupOf.get(code)))
    : Math.min(...followersOf(list).map((code) => groupOf.get(code))) - 1;
}

// The columns, left to right: { level, holdsCourses, ids, loose }. `loose` holds the courses with no
// arrows, which go underneath.
export function arrangeColumns({ boxes, arrows, courses, showsAlternatives }) {
  const links = linkBoxes(boxes, arrows);
  const groups = groupCourses(courses, links);
  const groupOf = new Map();
  groups.forEach(({ linked, loose }, index) =>
    [...linked, ...loose].forEach((code) => groupOf.set(code, index)),
  );

  const listsAfter = new Map([-1, ...groups.keys()].map((index) => [index, []]));
  for (const [id, { isCourse }] of boxes)
    if (!isCourse) listsAfter.get(groupBefore(id, groupOf, links, showsAlternatives)).push(id);
  const listColumn = (index, level) => ({
    level,
    holdsCourses: false,
    ids: listsAfter.get(index),
    loose: [],
  });

  return [
    listColumn(-1, groups[0].level),
    ...groups.flatMap(({ level, linked, loose }, index) => [
      { level, holdsCourses: true, ids: linked, loose },
      listColumn(index, level),
    ]),
  ].filter(({ holdsCourses, ids }) => holdsCourses || ids.length);
}
