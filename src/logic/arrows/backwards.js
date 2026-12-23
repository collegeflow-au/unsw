// Arrows to a course that is level with or behind their source: two courses of one column that are
// taken together, or a Level 2 course that opens a Level 1 one. They turn round beside the source,
// run back between the boxes, and turn again to arrive at the target from its left like any other.
import { writePath } from "./curves.js";
import { findFreeHeight, goAround } from "./obstacles.js";
import { smoothRoute } from "./routes.js";

const TURN = 32; // how far the points that shape a turn stand out. The line goes three quarters as far
const PAST_BOX = 10;

// The level gap beside a box where the line can pass over or under it.
function findGap({ x, halfWidth }, y, goal, room) {
  const reach = halfWidth + PAST_BOX;
  return findFreeHeight({ left: x - reach, right: x + reach, y, goal }, room);
}

// The boxes stacked beside this one that a turn from y to its own height passes, itself included.
const passedBoxes = ({ x, y: own, halfWidth }, y, boxes) =>
  [...boxes.values()].filter(
    (box) =>
      Math.abs(box.x - x) < box.halfWidth + halfWidth &&
      box.y + box.halfHeight > Math.min(y, own) &&
      box.y - box.halfHeight < Math.max(y, own),
  );

const writeTurn = (from, to, reach) =>
  `C${from.x + reach},${from.y} ${to.x + reach},${to.y} ${to.x},${to.y}`;

// From `start` on the right of the `source` box to `end` on the left of the `target` box. Gives the
// path, and points around the area that it covers.
export function drawBackwards({ start, end, source, target, boxes, lane }) {
  const room = { boxes, skip: new Set() };
  const isSameColumn = Math.abs(source.x - target.x) < source.halfWidth + target.halfWidth;
  const leavingHeight = findGap(source, source.y, target.y, room);
  const arrivingHeight = findGap(
    target,
    isSameColumn ? leavingHeight : target.y,
    leavingHeight,
    room,
  );
  const rightEdges = passedBoxes(source, leavingHeight, boxes).map((box) => box.x + box.halfWidth);
  const leftEdges = passedBoxes(target, arrivingHeight, boxes).map((box) => box.x - box.halfWidth);
  const leaving = { x: Math.max(start.x, ...rightEdges), y: leavingHeight };
  const arriving = { x: Math.min(end.x, ...leftEdges), y: arrivingHeight };
  // The way back is worked out from left to right, as every other route is, and then turned round.
  // It stays level past the two boxes themselves, because there can be others right above or below.
  const pastTarget = { x: target.x + target.halfWidth + PAST_BOX, y: arrivingHeight };
  const beforeSource = { x: source.x - source.halfWidth - PAST_BOX, y: leavingHeight };
  const forwards = isSameColumn
    ? [arriving, ...goAround(arriving, leaving, room, lane)]
    : [arriving, pastTarget, ...goAround(pastTarget, beforeSource, room, lane), leaving];
  const route = smoothRoute(forwards, room, new Set()).reverse();
  const back = writePath(route).replace(/^M[^A-Z]*/, "");
  const path = `M${start.x},${start.y}${writeTurn(start, leaving, TURN)}${back}${writeTurn(arriving, end, -TURN)}`;
  const sides = [
    { x: leaving.x + TURN, y: start.y },
    { x: arriving.x - TURN, y: end.y },
  ];
  return { path, covered: [...route, ...sides] };
}
