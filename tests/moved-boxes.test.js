// Remembering how far a visitor moved each box.
import { test } from "node:test";
import assert from "node:assert/strict";
import { measureMoves, nameBoxes } from "../src/logic/moved-boxes.js";

const list = (id, ...options) => ({ id, title: "Any 1 of", options });

test("a list box goes by its words, so a change in its number makes no difference", () => {
  const before = nameBoxes({ courses: ["ECON1101"], lists: [list("J1", "ECON1101", "COMM1100")] });
  const after = nameBoxes({
    courses: ["ECON1101"],
    lists: [list("J1", "MATH1131"), list("J2", "ECON1101", "COMM1100")],
  });
  assert.equal(before.get("ECON1101"), "ECON1101");
  assert.equal(before.get("J1"), after.get("J2"));
  assert.notEqual(after.get("J1"), after.get("J2"));
});

test("two boxes with the same words have different names", () => {
  const names = nameBoxes({ courses: [], lists: [list("J1", "MATH1131"), list("J2", "MATH1131")] });
  assert.notEqual(names.get("J1"), names.get("J2"));
});

test("only boxes away from their place count as moved, in whole units", () => {
  const home = { x: 100, y: 50 };
  const boxes = new Map([
    ["ECON1101", { name: "ECON1101", home, x: 130.4, y: 29.6 }],
    ["ECON1102", { name: "ECON1102", home, x: 100.2, y: 50 }],
    ["J1", { name: "Any 1 of MATH1131", home, x: 100, y: 60 }],
  ]);
  assert.deepEqual(measureMoves(boxes), {
    ECON1101: [30, -20],
    "Any 1 of MATH1131": [0, 10],
  });
});
