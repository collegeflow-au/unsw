// Where the layout puts boxes and how arrows are routed, tried on small charts without a browser.
// The whole real chart is checked in e2e/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pointOnCurve, writePath } from "../src/logic/arrows/curves.js";
import { buildNets, isNetAffected, routeNet } from "../src/logic/arrows/nets.js";
import { findFreeHeight, goAround, isClear } from "../src/logic/arrows/obstacles.js";
import { layOutChart } from "../src/logic/layout/layout.js";

// Points along a path of straight lines and curves, close enough to see what it touches.
function samplePath(path) {
  const points = [];
  let from = null;
  for (const [, letter, list] of path.matchAll(/([MLC])([^MLC]*)/g)) {
    const [, ...pairs] = [null, ...list.trim().matchAll(/(-?[\d.]+),(-?[\d.]+)/g)];
    const ends = pairs.map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
    const to = ends.at(-1);
    const [a, b] = letter === "C" ? ends : [from, to];
    for (let step = 0; from && step <= 50; step++) {
      const t = step / 50;
      const mix = (key) =>
        (1 - t) ** 3 * from[key] +
        3 * (1 - t) ** 2 * t * a[key] +
        3 * (1 - t) * t ** 2 * b[key] +
        t ** 3 * to[key];
      points.push({ x: mix("x"), y: mix("y") });
    }
    from = to;
  }
  return points;
}

const course = () => ({ isCourse: true, halfWidth: 100, halfHeight: 30 });
const list = () => ({ isCourse: false, halfWidth: 60, halfHeight: 40 });

// ECON1101 and ECON1102 lead to a list, which leads to three Level 2 courses. One of those leads on
// to Level 3, and ECON1101 also runs straight there, past Level 2. ECON1999 has no arrows.
function drawSmallChart({ showsAlternatives = false } = {}) {
  const courses = "ECON1101 ECON1102 ECON1999 ECON2101 ECON2102 ECON2103 ECON3101".split(" ");
  const boxes = new Map([...courses.map((code) => [code, course()]), ["J1", list()]]);
  const arrows = [
    ["ECON1101", "J1", "alternative"],
    ["ECON1102", "J1", "alternative"],
    ["J1", "ECON2101", "required"],
    ["J1", "ECON2102", "required"],
    ["J1", "ECON2103", "required"],
    ["ECON2101", "ECON3101", "required"],
    ["ECON1101", "ECON3101", "required"],
  ].map(([from, to, kind]) => ({ from, to, kind }));
  const layout = layOutChart({ boxes, arrows, courses, showsAlternatives });
  for (const [id, position] of layout.positions) Object.assign(boxes.get(id), position);
  const chart = { boxes, trunks: layout.trunks, movedBoxes: new Set(), showsAlternatives };
  const nets = buildNets({ boxes, arrows, showsAlternatives });
  return { ...layout, boxes, arrows, nets, route: (net) => routeNet(net, chart), chart };
}

test("every box gets a place inside its own level, and none overlap", () => {
  const { boxes, bands, positions } = drawSmallChart();
  assert.equal(positions.size, boxes.size);
  assert.deepEqual(
    bands.map(({ level }) => level),
    [1, 2, 3],
  );
  for (const [id, { x, halfWidth, isCourse }] of boxes) {
    if (!isCourse) continue;
    const band = bands.find(({ level }) => level === Number(id[4]));
    assert.ok(x - halfWidth >= band.left && x + halfWidth <= band.right, id);
  }
  const placed = [...boxes];
  placed.forEach(([id, a], index) =>
    placed.slice(index + 1).forEach(([other, b]) => {
      const isApart =
        Math.abs(a.x - b.x) >= a.halfWidth + b.halfWidth ||
        Math.abs(a.y - b.y) >= a.halfHeight + b.halfHeight;
      assert.ok(isApart, `${id} and ${other}`);
    }),
  );
});

test("the same chart comes out the same every time", () => {
  assert.deepEqual(drawSmallChart().positions, drawSmallChart().positions);
});

test("a course without arrows goes underneath its level", () => {
  const { boxes } = drawSmallChart();
  assert.ok(boxes.get("ECON1999").y > boxes.get("ECON1101").y);
  assert.ok(boxes.get("ECON1999").y > boxes.get("ECON1102").y);
});

test("every arrow gets a path that starts at its box and ends just before its target", () => {
  for (const showsAlternatives of [false, true]) {
    const { boxes, arrows, nets, route } = drawSmallChart({ showsAlternatives });
    const paths = new Map(nets.flatMap((net) => [...route(net).paths]));
    assert.equal(paths.size, arrows.length);
    for (const [{ from, to }, path] of paths) {
      const numbers = path.match(/-?[\d.]+/g).map(Number);
      const source = boxes.get(from);
      const target = boxes.get(to);
      assert.ok(Math.abs(numbers[0] - (source.x + source.halfWidth)) < 0.1, `${from} to ${to}`);
      assert.ok(Math.abs(numbers.at(-2) - (target.x - target.halfWidth - 5)) < 0.1);
      assert.ok(Math.abs(numbers.at(-1) - target.y) <= target.halfHeight);
    }
  }
});

test("a group of arrows shares the start of its path, then splits", () => {
  const { nets, route } = drawSmallChart();
  const group = nets.find((net) => net.from === "J1");
  const [first, ...others] = [...route(group).paths.values()].map((path) => path.split(/(?=[CL])/));
  for (const other of others) assert.equal(other[1], first[1]);
  assert.equal(new Set([first, ...others].map((pieces) => pieces.at(-1))).size, 3);
});

test("a moved box affects the arrows that touch it or pass it, and no others", () => {
  const { nets, route, boxes } = drawSmallChart();
  const net = nets.find(({ from }) => from === "ECON2101");
  const { area } = route(net);
  assert.ok(isNetAffected(net, area, "ECON3101", boxes.get("ECON3101")));
  const farAway = { ...course(), x: area.left - 1000, y: area.top - 1000 };
  assert.ok(!isNetAffected(net, area, "ECON1999", farAway));
  assert.ok(isNetAffected(net, area, "ECON1999", { ...farAway, x: area.left, y: area.top }));
});

test("a line in the way of a box goes round it", () => {
  const boxes = new Map([["ECON2101", { ...course(), x: 300, y: 100 }]]);
  const room = { boxes, skip: new Set() };
  const from = { x: 0, y: 110 };
  const to = { x: 600, y: 110 };
  assert.equal(isClear(from, to, room), false);
  assert.equal(findFreeHeight({ left: 0, right: 600, y: 110 }, room), 139);

  const route = [from, ...goAround(from, to, room, 0)];
  assert.ok(route.length > 2);
  for (let index = 1; index < route.length; index++)
    assert.ok(isClear(route[index - 1], route[index], { boxes, skip: new Set() }));
  // A line may touch the boxes it belongs to.
  assert.equal(isClear(from, to, { boxes, skip: new Set(["ECON2101"]) }), true);
});

test("curves leave and arrive level, and straight pieces are written as lines", () => {
  const from = { x: 0, y: 0 };
  const to = { x: 100, y: 50 };
  assert.deepEqual(pointOnCurve(from, to, 0), from);
  assert.deepEqual(pointOnCurve(from, to, 1), to);
  assert.deepEqual(pointOnCurve(from, to, 0.5), { x: 50, y: 25 });
  assert.equal(writePath([from, to, { x: 150, y: 50 }]), "M0,0C50,0 50,50 100,50L150,50");
});

test("a curve that swings past its ends is checked against the boxes it swings through", () => {
  const boxes = new Map([["ECON2403", { x: 200, y: -70, halfWidth: 40, halfHeight: 20 }]]);
  const room = { boxes, skip: new Set() };
  const start = { x: 0, y: 0, slope: -0.8 };
  const end = { x: 600, y: 0 };
  assert.ok(pointOnCurve(start, end, 0.35).y < -60, "it rises well above both ends");
  assert.ok(!isClear(start, end, room));
  assert.ok(isClear({ ...start, slope: 0 }, end, room));
});

test("a course whose alternatives are all off the chart still gets a place", () => {
  const boxes = new Map([
    ["ECON2101", course()],
    ["J1", list()],
  ]);
  const arrows = [{ from: "J1", to: "ECON2101", kind: "required" }];
  for (const showsAlternatives of [false, true]) {
    const { positions } = layOutChart({ boxes, arrows, courses: ["ECON2101"], showsAlternatives });
    assert.ok(positions.get("J1").x < positions.get("ECON2101").x, "the list comes first");
  }
});

test("an arrow's area takes in how far its curves swing out", () => {
  const { nets, route } = drawSmallChart();
  for (const net of nets) {
    const { area, paths } = route(net);
    if (!area) continue;
    const numbers = [...paths.values()].flatMap((path) => path.match(/-?[\d.]+,-?[\d.]+/g));
    for (const pair of numbers) {
      const y = Number(pair.split(",")[1]);
      assert.ok(y >= area.top - 0.1 && y <= area.bottom + 0.1, `${net.id} at ${pair}`);
    }
  }
});

test("an arrow to a course that is level with or behind its source goes round the boxes", () => {
  const place = (x, y) => ({ ...course(), x, y });
  // ECON2101 and ECON2102 are stacked, and ECON1103 stands between ECON2101 and ECON1101.
  const boxes = new Map([
    ["ECON1101", place(120, 100)],
    ["ECON1103", place(400, 100)],
    ["ECON2101", place(680, 100)],
    ["ECON2102", place(680, 190)],
  ]);
  for (const to of ["ECON2102", "ECON1101"]) {
    const arrows = [{ from: "ECON2101", to, kind: "required" }];
    const [net] = buildNets({ boxes, arrows, showsAlternatives: false });
    const chart = { boxes, trunks: new Map(), movedBoxes: new Set(), showsAlternatives: false };
    const { paths, area } = routeNet(net, chart);
    const numbers = paths
      .get(arrows[0])
      .match(/-?[\d.]+/g)
      .map(Number);
    assert.deepEqual(numbers.slice(0, 2), [780, 100], "it leaves from the right");
    const target = boxes.get(to);
    assert.deepEqual(numbers.slice(-2), [target.x - 105, target.y], "it arrives from the left");
    for (const point of samplePath(paths.get(arrows[0])))
      for (const [code, box] of boxes) {
        const isBehind =
          Math.abs(point.x - box.x) < box.halfWidth && Math.abs(point.y - box.y) < box.halfHeight;
        assert.ok(!isBehind, `${to}: runs behind ${code} at ${point.x}, ${point.y}`);
      }
    assert.ok(area.right > 780 && area.left < target.x - 100);
  }
});
