// Which arrows link a visitor's own courses to each other.
import { test } from "node:test";
import assert from "node:assert/strict";
import { findArrowsBetween } from "../src/logic/arrows/arrows-between.js";

const ARROWS = [
  { from: "ECON1101", to: "ECON2101" },
  { from: "ECON2101", to: "ECON3101" },
  { from: "ECON1101", to: "J1" },
  { from: "COMM1100", to: "J1" },
  { from: "J1", to: "ECON2102" },
  { from: "J1", to: "ECON2103" },
];

const linksBetween = (...courses) =>
  findArrowsBetween(new Set(courses), ARROWS, (id) => !id.startsWith("J")).map(
    ({ from, to }) => `${from} ${to}`,
  );

test("an arrow shows only when the courses at both ends are chosen", () => {
  assert.deepEqual(linksBetween("ECON1101", "ECON2101"), ["ECON1101 ECON2101"]);
  assert.deepEqual(linksBetween("ECON1101", "ECON3101"), []);
});

test("a list box links the chosen courses on its two sides, and no others", () => {
  assert.deepEqual(linksBetween("ECON1101", "ECON2102"), ["ECON1101 J1", "J1 ECON2102"]);
  assert.deepEqual(linksBetween("ECON1101", "COMM1100"), []);
  assert.deepEqual(linksBetween("ECON2102", "ECON2103"), []);
});
