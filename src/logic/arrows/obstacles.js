// Keeps arrows from running behind boxes. In every function here, `room` is { boxes, skip }: all the
// boxes, and the ids of the ones an arrow may touch because it starts or ends there.
import { pointOnCurve, shapingHeights } from "./curves.js";

const CLEARANCE = 9;
const SAMPLE_LENGTH = 14; // a curve is checked at points about this far apart
const MOST_DETOURS = 6;

const distanceBetween = (from, to) => Math.hypot(to.x - from.x, to.y - from.y);
const countSamples = (from, to, most) =>
  Math.max(16, Math.min(most, Math.ceil(distanceBetween(from, to) / SAMPLE_LENGTH)));

function boxesBetween(left, right, { boxes, skip }) {
  const found = [];
  for (const [id, { x, y, halfWidth, halfHeight }] of boxes) {
    if (skip.has(id) || x + halfWidth < left || x - halfWidth > right) continue;
    found.push({
      left: x - halfWidth,
      top: y - halfHeight,
      right: x + halfWidth,
      bottom: y + halfHeight,
    });
  }
  return found;
}

// The boxes a curve could meet. A curve that leaves or arrives at an angle can rise above its two
// ends or dip below them, but never past the points that shape it.
function boxesNearCurve(from, to, room, margin) {
  const heights = [from.y, to.y, ...shapingHeights(from, to)];
  const top = Math.min(...heights) - margin;
  const bottom = Math.max(...heights) + margin;
  return boxesBetween(from.x, to.x, room).filter((box) => box.bottom > top && box.top < bottom);
}

const isInside = ({ x, y }, box, margin) =>
  x > box.left - margin &&
  x < box.right + margin &&
  y > box.top - margin &&
  y < box.bottom + margin;

// The nearest height to y where a level line from left to right misses every box. `goal` is where
// the line is heading, which decides between going over and going under.
export function findFreeHeight({ left, right, y, extra = 0, goal = y }, room) {
  const margin = CLEARANCE + extra;
  const blocked = [];
  const ranges = boxesBetween(left, right, room)
    .map((box) => ({ top: box.top - margin, bottom: box.bottom + margin }))
    .sort((a, b) => a.top - b.top);
  for (const range of ranges) {
    const last = blocked[blocked.length - 1];
    if (last && range.top < last.bottom) last.bottom = Math.max(last.bottom, range.bottom);
    else blocked.push(range);
  }
  const hit = blocked.find(({ top, bottom }) => y > top && y < bottom);
  if (!hit) return y;
  const cost = (height) => Math.abs(height - y) + Math.abs(height - goal);
  return cost(hit.top) < cost(hit.bottom) && hit.top > 0 ? hit.top : hit.bottom;
}

export function isClear(from, to, room) {
  const boxes = boxesNearCurve(from, to, room, 9);
  if (!boxes.length) return true;
  const samples = countSamples(from, to, 80);
  for (let sample = 1; sample < samples; sample++) {
    const point = pointOnCurve(from, to, sample / samples);
    if (boxes.some((box) => isInside(point, box, 8))) return false;
  }
  return true;
}

function findFirstHit(from, to, room) {
  const boxes = boxesNearCurve(from, to, room, 5);
  if (!boxes.length) return null;
  const samples = countSamples(from, to, 60);
  for (let sample = 1; sample < samples; sample++) {
    const point = pointOnCurve(from, to, sample / samples);
    const box = boxes.find((candidate) => isInside(point, candidate, 5));
    if (box) return { box, y: point.y };
  }
  return null;
}

// The points after `from` on the way to `to`, with a level stretch past any box in the way. `extra`
// keeps neighbouring lines apart where there's room for it.
export function goAround(from, to, room, extra, depth = 0) {
  const length = to.x - from.x;
  if (length < 30 || depth > MOST_DETOURS) return [to];
  const hit = findFirstHit(from, to, room);
  if (!hit) return [to];
  const lead = Math.min(26, length * 0.3);
  const left = Math.max(hit.box.left - 10, from.x + lead);
  const right = Math.min(hit.box.right + 10, to.x - lead);
  if (right <= left) return [to];

  const search = { left, right, y: hit.y, goal: to.y };
  let y = findFreeHeight({ ...search, extra }, room);
  if (Math.abs(y - hit.y) > 30 && extra) y = findFreeHeight(search, room);
  const before = { x: left, y };
  const after = { x: right, y };
  return [
    ...goAround(from, before, room, extra, depth + 1),
    after,
    ...goAround(after, to, room, extra, depth + 1),
  ];
}
