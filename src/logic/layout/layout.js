// Works out where every box goes. Boxes sit in columns by level (columns.js), in an order that
// keeps crossings low (order.js), at heights that keep lines straight (heights.js). This file puts
// those steps together and spaces the columns out.
import { arrangeColumns } from "./columns.js";
import { settleHeights } from "./heights.js";
import { findBestOrder } from "./order.js";
import { addStops } from "./stops.js";

// Past this many stops, the slower steps take fewer rounds.
const BIG_CHART = 700;

const TOP = 44; // clear of the level headings
const BOTTOM = 90; // clear of the buttons
const LEFT_EDGE = 36;
const RIGHT_EDGE = 36;
const LEVEL_EDGE = 18;
const LEVEL_GAP = 12;
const COLUMN_GAP = 84;
const LOOSE_GAP_ABOVE = 70;
const LOOSE_GAP_BELOW = 40;
const TRUNK_CLEARANCE = 8;

// All arrows of one kind from a course share a trunk.
export const trunkId = ({ from, kind }) => `${from}|${kind}`;

// Sets column.x (its middle), column.halfWidth and column.right. Gaps widen with the height their
// arrows have to climb, so that curves stay gentle. Gives back the bands behind the levels.
function spaceColumns(columns, courseHalfWidth) {
  const climbs = columns.map(() => 0);
  for (const { stops } of columns)
    for (const stop of stops)
      for (const before of stop.left)
        climbs[before.column] = Math.max(climbs[before.column], Math.abs(before.y - stop.y));

  const bands = [];
  let x = 0;
  columns.forEach((column, index) => {
    if (!index || columns[index - 1].level !== column.level) {
      if (index) {
        bands[bands.length - 1].right = x + LEVEL_EDGE;
        x += LEVEL_EDGE + LEVEL_GAP;
      }
      bands.push({ level: column.level, left: x });
    }
    x += index ? COLUMN_GAP + Math.min(190, climbs[index - 1] * 0.24) : LEFT_EDGE;
    column.halfWidth = column.holdsCourses
      ? courseHalfWidth
      : Math.max(...column.stops.map((stop) => stop.halfWidth));
    column.x = x + column.halfWidth;
    x += 2 * column.halfWidth;
    column.right = x;
  });
  bands[bands.length - 1].right = x + RIGHT_EDGE;
  return bands;
}

// Courses without arrows go in rows underneath their level. Gives back where the lowest row ends.
function placeLooseCourses(columns, bands, boxes, positions) {
  let lowest = TOP;
  for (const { level } of bands) {
    const inLevel = columns.filter((column) => column.level === level);
    const courseColumns = inLevel.filter((column) => column.holdsCourses);
    const loose = courseColumns.flatMap((column) => column.loose).sort();
    const gap = loose.length ? LOOSE_GAP_ABOVE : 0;
    const stops = inLevel.flatMap((column) => column.stops);
    // Arrows to and from other levels can dip below everything in this one.
    const lineEnds = stops.flatMap((stop) => [...stop.left, ...stop.right]);
    let y = Math.max(
      TOP,
      ...stops.map((stop) => stop.y + stop.halfHeight + gap),
      ...lineEnds.map((stop) => stop.y + LOOSE_GAP_BELOW),
    );
    for (let start = 0; start < loose.length; start += courseColumns.length) {
      const row = loose.slice(start, start + courseColumns.length);
      const halfHeight = Math.max(...row.map((code) => boxes.get(code).halfHeight));
      row.forEach((code, index) =>
        positions.set(code, { x: courseColumns[index].x, y: y + halfHeight }),
      );
      y += 2 * halfHeight + LOOSE_GAP_BELOW;
    }
    lowest = Math.max(lowest, y);
  }
  return lowest;
}

// Where the shared trunk of each course and kind of arrow runs level through the columns it passes.
function findTrunks(columns, arrows, stopOf, passedBy) {
  const trunks = new Map();
  for (const arrow of arrows) {
    const id = trunkId(arrow);
    if (!trunks.has(id))
      trunks.set(id, { right: columns[stopOf.get(arrow.from).column].right, stops: new Set() });
    for (const stop of passedBy.get(arrow) || []) trunks.get(id).stops.add(stop);
  }
  for (const trunk of trunks.values())
    trunk.stops = [...trunk.stops]
      .map(({ column, y }) => ({
        left: columns[column].x - columns[column].halfWidth - TRUNK_CLEARANCE,
        right: columns[column].right + TRUNK_CLEARANCE,
        y,
      }))
      .sort((a, b) => a.left - b.left);
  return trunks;
}

// boxes: a Map from id to { isCourse, halfWidth, halfHeight }.
// Gives { positions, bands, trunks, width, height }, where positions are the middles of the boxes.
export function layOutChart({ boxes, arrows, courses, showsAlternatives }) {
  const columns = arrangeColumns({ boxes, arrows, courses, showsAlternatives });
  const { stopOf, passedBy } = addStops(columns, { boxes, arrows, showsAlternatives });

  const passing = columns.flatMap(({ stops }) => stops).filter((stop) => stop.isPassing);
  const size = boxes.size + passing.length > BIG_CHART ? "big" : "small";
  const order = findBestOrder(columns, size);
  columns.forEach((column, index) => {
    // Boxes whose arrows are all hidden go first, by code.
    const quiet = order[index].filter((stop) => !stop.hasArrows);
    const others = order[index].filter((stop) => stop.hasArrows);
    column.stops = [...quiet.sort((a, b) => (a.id < b.id ? -1 : 1)), ...others];
  });
  settleHeights(columns, size, TOP);

  const courseHalfWidth = Math.max(...courses.map((code) => boxes.get(code).halfWidth));
  const bands = spaceColumns(columns, courseHalfWidth);
  const positions = new Map();
  for (const { stops, holdsCourses, x, halfWidth } of columns)
    for (const stop of stops)
      if (!stop.isPassing)
        positions.set(stop.id, {
          x: holdsCourses ? x : x - halfWidth + stop.halfWidth,
          y: stop.y,
        });
  const lowest = placeLooseCourses(columns, bands, boxes, positions);

  return {
    positions,
    bands,
    trunks: findTrunks(columns, arrows, stopOf, passedBy),
    width: bands[bands.length - 1].right,
    height: lowest + BOTTOM,
  };
}
