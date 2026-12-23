// Finds a simple route for an arrow, and takes unneeded steps out of it.
import { isClear } from "./obstacles.js";

const SHORTEST_CURVE = 20;
// A curve shorter than this share of its climb looks like a wall.
const STEEPEST = 0.35;
const isGentle = (from, to) => to.x - from.x >= Math.abs(to.y - from.y) * STEEPEST;

// The fewest curves from `start` to `end`. `stops` are the level stretches through the columns on
// the way; any that a longer curve can clear on its own are left out. Gives the points after the
// start, or null when no such route is clear.
export function findFewestCurves(start, stops, end, room) {
  const stages = [
    { out: start },
    ...stops.map(({ left, right, y }) => ({ in: { x: left, y }, out: { x: right, y } })),
    { in: end },
  ];
  const last = stages.length - 1;
  const curves = stages.map((_, index) => (index ? Infinity : 0));
  const cameFrom = [];
  for (let to = 1; to <= last; to++)
    for (let from = 0; from < to; from++) {
      const leaving = stages[from].out;
      const arriving = stages[to].in;
      if (curves[from] + 1 >= curves[to] || arriving.x - leaving.x < SHORTEST_CURVE) continue;
      const isLongJump = from < to - 1;
      if (isLongJump && !isGentle(leaving, arriving)) continue;
      if (!isClear(leaving, arriving, room)) continue;
      curves[to] = curves[from] + 1;
      cameFrom[to] = from;
    }
  if (curves[last] === Infinity) return null;

  const points = [];
  for (let stage = last; stage; stage = cameFrom[stage])
    points.unshift(...(stage === last ? [end] : [stages[stage].in, stages[stage].out]));
  return points;
}

const HEIGHTS_TO_TRY = [0, 6, -6, 12, -12, 20, -20, 30, -30];

// Replaces the level stretch between two points with one point that the line slopes through, if some
// height for it keeps both halves clear.
function slopeThrough(before, stretch, after, room) {
  const [start, end] = stretch;
  const x = (start.x + end.x) / 2;
  for (const offset of HEIGHTS_TO_TRY) {
    const y = start.y + offset;
    const slopeIn = (y - before.y) / (x - before.x);
    const slopeOut = (after.y - y) / (after.x - x);
    const goesOneWay = slopeIn * slopeOut > 0;
    const slope = goesOneWay ? (2 * slopeIn * slopeOut) / (slopeIn + slopeOut) : 0;
    const middle = { x, y, slope };
    if (offset && !slope) continue;
    if (isClear(before, middle, room) && isClear(middle, after, room)) return middle;
  }
  return null;
}

// Takes the steps out of a line. Where it runs level past a box, it slopes through instead if that
// still clears everything. Points in `fixed` stay, because other arrows split off there.
export function smoothRoute(route, room, fixed) {
  const points = [...route];
  for (let at = 1; at < points.length - 1; at++) {
    const before = points[at - 1];
    const here = points[at];
    const next = points[at + 1];
    const isStretch =
      at < points.length - 2 && Math.abs(here.y - next.y) < 0.3 && !here.slope && !next.slope;
    const after = isStretch ? points[at + 2] : next;
    if (fixed.has(here) || (isStretch && fixed.has(next))) continue;

    const canSkip =
      after.x - before.x > Math.abs(after.y - before.y) * STEEPEST && isClear(before, after, room);
    if (canSkip) {
      points.splice(at, isStretch ? 2 : 1);
      at = Math.max(0, at - 2);
      continue;
    }
    if (!isStretch) continue;
    const middle = slopeThrough(before, [here, next], after, room);
    if (middle) points.splice(at, 2, middle);
  }
  return points;
}
