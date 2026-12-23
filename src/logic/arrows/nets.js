// Routes the arrows. All arrows of one kind from a course form a net: one trunk that splits shortly
// before its targets. A later batch of targets continues from the split before it.
import { trunkId } from "../layout/layout.js";
import { drawBackwards } from "./backwards.js";
import { shapingHeights, writeDirectPath, writePath } from "./curves.js";
import { findFreeHeight, goAround } from "./obstacles.js";
import { findFewestCurves, smoothRoute } from "./routes.js";

const ARROWHEAD = 5;
const SPACE_BETWEEN_ENDS = 13;
const SPACE_BETWEEN_TRUNKS = 12;
// Neighbouring nets keep a little more or less distance from boxes, so they don't run together.
const LANES = 3;
const LANE_WIDTH = 4;
// Targets this close to each other across the chart leave the trunk together.
const BATCH_WIDTH = 90;

const lastOf = (list) => list[list.length - 1];
const averageOf = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const spread = (index, count, space) => (index - (count - 1) / 2) * space;

function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

// Spreads the arrows arriving at each course over its left side. Arrows into a list share a point.
function spreadArrivals(boxes, arrows, isDrawn) {
  const arrivalOf = new Map();
  for (const [id, arriving] of groupBy(arrows, ({ to }) => to)) {
    const box = boxes.get(id);
    const drawn = arriving
      .filter(isDrawn)
      .sort((a, b) => boxes.get(a.from).y - boxes.get(b.from).y);
    const room = (2 * box.halfHeight * 0.7) / Math.max(1, drawn.length);
    const space = box.isCourse ? Math.min(SPACE_BETWEEN_ENDS, room) : 0;
    for (const arrow of arriving) arrivalOf.set(arrow, box.y);
    drawn.forEach((arrow, index) =>
      arrivalOf.set(arrow, box.y + spread(index, drawn.length, space)),
    );
  }
  return arrivalOf;
}

// The nets, each { id, from, kind, lane, start, ends }. `start` and each end's `point` are where the
// lines touch the boxes.
export function buildNets({ boxes, arrows, showsAlternatives }) {
  const isDrawn = ({ kind }) => showsAlternatives || kind !== "alternative";
  const arrivalOf = spreadArrivals(boxes, arrows, isDrawn);
  const nets = [];
  for (const [from, leaving] of groupBy(arrows, (arrow) => arrow.from)) {
    const box = boxes.get(from);
    const own = [...groupBy(leaving, trunkId)].map(([id, group]) => ({
      id,
      from,
      kind: group[0].kind,
      start: { x: box.x + box.halfWidth, y: box.y },
      ends: group.map((arrow) => {
        const target = boxes.get(arrow.to);
        const x = target.x - target.halfWidth - ARROWHEAD;
        return { arrow, point: { x, y: arrivalOf.get(arrow) } };
      }),
      targetHeight: averageOf(group.map((arrow) => boxes.get(arrow.to).y)),
    }));
    const drawn = own.filter(isDrawn).sort((a, b) => a.targetHeight - b.targetHeight);
    drawn.forEach((net, index) => {
      net.start.y = box.y + spread(index, drawn.length, SPACE_BETWEEN_TRUNKS);
    });
    nets.push(...own);
  }
  nets.forEach((net, index) => (net.lane = (index % LANES) * LANE_WIDTH));
  return nets;
}

// Targets that leave the trunk in the same place, left to right.
function batchEnds(ends, stops) {
  const batches = [];
  for (const end of ends) {
    const stopsPassed = stops.filter((stop) => stop.right < end.point.x - 24).length;
    const last = lastOf(batches);
    if (last && last.stopsPassed === stopsPassed && end.point.x - last.x <= BATCH_WIDTH)
      last.ends.push(end);
    else batches.push({ stopsPassed, x: end.point.x, ends: [end] });
  }
  return batches;
}

// The trunk as points, up to and past each of its stops: legs[2] has passed two of them.
function drawTrunk(start, trunk, stops, room, lane) {
  const stem = [start];
  if (trunk && trunk.right > start.x + 4) {
    const isFree =
      findFreeHeight({ left: start.x, right: trunk.right, y: start.y }, room) === start.y;
    if (isFree) stem.push({ x: trunk.right, y: start.y });
  }
  const legs = [stem];
  stops.forEach(({ left, right, y }, index) => {
    const soFar = legs[index];
    legs.push([...soFar, ...goAround(lastOf(soFar), { x: left, y }, room, lane), { x: right, y }]);
  });
  return legs;
}

// Where a batch splits off: close to its targets, and already some of the way to their height.
function chooseSplit(from, batch, room, lane) {
  const heights = batch.ends.map(({ point }) => point.y);
  const top = Math.min(...heights);
  const bottom = Math.max(...heights);
  const length = batch.x - from.x;
  const tallest = Math.max(bottom - top, Math.abs(from.y - (top + bottom) / 2) * 0.5);
  const fan = Math.max(56, Math.min(230, tallest * 0.45));
  const x = Math.max(from.x + length * 0.38, batch.x - fan);
  const middle = Math.max(top, Math.min(bottom, averageOf(heights)));
  const wanted = from.y + (middle - from.y) * Math.min(1, (x - from.x) / 140);
  return {
    x,
    y: findFreeHeight({ left: x - 16, right: x + 10, y: wanted, extra: lane }, room),
  };
}

// The part of the route that a batch of targets shares. Gives { route, isSplit }. `previous` is the
// route up to the last split, if there has been one.
function routeStem(batch, { net, stops, legs, splits, previous, boxes }) {
  const { start, lane, from } = net;
  const leg = legs[batch.stopsPassed];
  const stem = lastOf(leg).x > batch.x - 24 ? [start] : leg;
  const stopsPassed = stops.slice(0, batch.stopsPassed);
  const lastSplit = previous && lastOf(previous);
  const canContinue = (x) => lastSplit && lastSplit.x < x - 60;

  const count = batch.ends.length;
  const isFar = batch.x - (lastSplit || start).x > 200;
  if ((count > 2 || (count > 1 && isFar)) && batch.x - lastOf(stem).x > 60) {
    const room = { boxes, skip: new Set([from]) };
    const split = chooseSplit(lastOf(stem), batch, room, lane);
    const simplest = findFewestCurves(start, stopsPassed, split, room);
    let route = simplest
      ? [start, ...simplest]
      : [...stem, ...goAround(lastOf(stem), split, room, lane)];
    if (canContinue(split.x)) {
      const onwards = goAround(lastSplit, split, room, lane);
      if (onwards.length <= 5) route = [...previous, ...onwards];
    }
    route = smoothRoute(route, room, splits);
    splits.add(split);
    return { route, isSplit: true };
  }

  if (count > 1) return { route: stem, isSplit: false };

  const [{ arrow, point }] = batch.ends;
  const room = { boxes, skip: new Set([from, arrow.to]) };
  let route = stem;
  const simplest = findFewestCurves(start, stopsPassed, point, room);
  if (simplest) route = [start, ...simplest.slice(0, -1)];
  if (canContinue(point.x)) {
    const onwards = goAround(lastSplit, point, room, lane);
    if (onwards.length <= 5) route = [...previous, ...onwards.slice(0, -1)];
  }
  return { route, isSplit: false };
}

// Plain curves: for arrows that only show for a picked course, when everything else is faded.
function drawDirectly(ends, start, paths) {
  for (const { arrow, point } of ends) paths.set(arrow, writeDirectPath(start, point));
}

// The area that a set of points covers.
function measureArea(points) {
  const across = points.map(({ x }) => x);
  const down = points.map(({ y }) => y);
  return {
    left: Math.min(...across),
    top: Math.min(...down),
    right: Math.max(...across),
    bottom: Math.max(...down),
  };
}

// The points that bend each curve of a route. A curve never swings out further than these.
const shapingPoints = (route) =>
  route
    .slice(1)
    .flatMap((point, index) =>
      shapingHeights(route[index], point).map((y) => ({ x: (route[index].x + point.x) / 2, y })),
    );

// Routes one net. Gives the path of each arrow, and the area they cover (null when none of them
// goes round anything). `trunks` comes from the layout, and `movedBoxes` holds the boxes dragged since.
export function routeNet(net, { boxes, trunks, movedBoxes, showsAlternatives }) {
  const { start, lane } = net;
  const paths = new Map();
  if (net.kind === "alternative" && !showsAlternatives) {
    drawDirectly(net.ends, start, paths);
    return { paths, area: null };
  }

  const ends = [...net.ends].sort((a, b) => a.point.x - b.point.x);
  const isAhead = ({ point }) => point.x >= start.x + 24;
  const covered = [start];
  for (const { arrow, point: end } of ends.filter((candidate) => !isAhead(candidate))) {
    const [source, target] = [boxes.get(net.from), boxes.get(arrow.to)];
    const drawn = drawBackwards({ start, end, source, target, boxes, lane });
    paths.set(arrow, drawn.path);
    covered.push(...drawn.covered);
  }

  // The trunk was planned for where the layout put the box, so a box that was dragged goes without.
  const room = { boxes, skip: new Set([net.from]) };
  const trunk = movedBoxes.has(net.from) ? null : trunks.get(net.id);
  const stops = (trunk?.stops ?? [])
    .filter((stop) => stop.left > start.x + 20)
    .map((stop) => ({ ...stop, y: findFreeHeight(stop, room) }));
  const legs = drawTrunk(start, trunk, stops, room, lane);

  const splits = new Set();
  let previous = null;
  for (const batch of batchEnds(ends.filter(isAhead), stops)) {
    const stem = routeStem(batch, { net, stops, legs, splits, previous, boxes });
    if (stem.isSplit) previous = stem.route;
    for (const { arrow, point } of batch.ends) {
      const ownRoom = { boxes, skip: new Set([net.from, arrow.to]) };
      const rest = goAround(lastOf(stem.route), point, ownRoom, lane);
      const route = smoothRoute([...stem.route, ...rest], ownRoom, splits);
      covered.push(...route, ...shapingPoints(route));
      paths.set(arrow, writePath(route));
    }
  }
  return { paths, area: measureArea(covered) };
}

// Would moving a box change this net? True when the box is one of its ends, or passes close to it.
const NEARBY = 70;
export function isNetAffected(net, area, id, box) {
  if (!area || net.from === id || net.ends.some(({ arrow }) => arrow.to === id)) return true;
  return (
    box.x + box.halfWidth > area.left - NEARBY &&
    box.x - box.halfWidth < area.right + NEARBY &&
    box.y + box.halfHeight > area.top - NEARBY &&
    box.y - box.halfHeight < area.bottom + NEARBY
  );
}
