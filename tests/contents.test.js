// What a view of the chart shows, tried on a handful of made-up courses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCatalogue } from "../src/logic/catalogue.js";
import { collectContents } from "../src/logic/contents.js";
import { writeForCopying } from "../src/logic/mermaid-source.js";

const catalogue = createCatalogue({
  courses: {
    ECON1101: { title: "Micro" },
    COMM1100: { title: "Decisions" },
    ECON2101: { title: "Micro 2", prerequisites: { any: ["ECON1101", "COMM1100"] } },
    ECON2102: { title: "Macro 2", prerequisites: { any: ["ECON1101", "COMM1100"] } },
    ECON3101: { title: 'Markets "A" & B', prerequisites: "ECON2101", corequisites: "ECON2102" },
    ECON4100: { title: "Honours", prerequisites: { all: ["ECON3101", { condition: "Honours" }] } },
    FINS2100: { title: "Finance", prerequisites: { any: ["DPST1013", "ECON1101"] } },
    MATH3000: {
      title: "Maths",
      prerequisites: { any: [{ condition: "By approval" }, { all: ["ECON1101", "ECON2101:CR"] }] },
    },
  },
  alsoOffered: ["DPST1013"],
});
const ECON = ["ECON2101", "ECON2102", "ECON3101"];
const show = (view) =>
  collectContents(catalogue, {
    listed: ECON,
    showsConnected: true,
    chain: null,
    showsHonours: false,
    ...view,
  });
const arrowsIn = ({ arrows }) => arrows.map(({ from, to, kind }) => `${from} ${kind} ${to}`);

test("only the listed courses show, or everything they build on as well", () => {
  assert.deepEqual(show({ showsConnected: false }).courses, ["ECON2101", "ECON2102", "ECON3101"]);
  assert.deepEqual(show().courses, ["COMM1100", "ECON1101", "ECON2101", "ECON2102", "ECON3101"]);
});

test("honours courses show in a chain only when asked for, or when the chain is their own", () => {
  assert.ok(!show({ chain: "ECON3101" }).courses.includes("ECON4100"));
  assert.ok(show({ chain: "ECON3101", showsHonours: true }).courses.includes("ECON4100"));
  assert.ok(show({ chain: "ECON4100" }).courses.includes("ECON4100"));
});

test("a chain runs both ways from its course", () => {
  assert.deepEqual(show({ chain: "ECON2102" }).courses, [
    "COMM1100",
    "ECON1101",
    "ECON2102",
    "ECON3101",
  ]);
});

test("alternatives become one list box, shared by courses in the same level", () => {
  const contents = show();
  assert.deepEqual(contents.lists, [
    { id: "J1", title: "Any 1 of", options: ["ECON1101", "COMM1100"], hasTwoColumns: false },
  ]);
  assert.deepEqual(arrowsIn(contents), [
    "ECON1101 alternative J1",
    "COMM1100 alternative J1",
    "J1 required ECON2101",
    "J1 required ECON2102",
    "ECON2101 required ECON3101",
    "ECON2102 same-term ECON3101",
  ]);
});

test("Diploma courses get no box, and a list left with one course becomes a plain arrow", () => {
  const contents = show({ listed: ["FINS2100"] });
  assert.deepEqual(contents.lists, []);
  assert.deepEqual(arrowsIn(contents), ["ECON1101 required FINS2100"]);
});

test("a combination reads as one option, with other conditions last", () => {
  const { lists } = show({ listed: ["MATH3000"] });
  assert.deepEqual(
    lists.find(({ options }) => options.length === 2 && /\+/.test(options)).options,
    ["ECON1101 + ECON2101 (CR)", "a condition"],
  );
});

test("the copied code holds every box, arrow, link and colour", () => {
  const code = writeForCopying(show(), catalogue, {
    black: "black",
    white: "white",
    yellow: "yellow",
    toDo: "red",
  });
  for (const line of [
    "flowchart LR",
    'subgraph L1["Level 1"]',
    'ECON3101["<b>ECON3101</b><br/>Markets #quot;A#quot; &amp; B"]:::b',
    'J1["Any 1 of<br/>ECON1101<br/>COMM1100"]:::j',
    "ECON1101 -.-> J1",
    "ECON2102 --o ECON3101",
    'click ECON1101 href "https://www.handbook.unsw.edu.au/undergraduate/courses/2027/ECON1101" _blank',
    "classDef o fill:white,color:black,stroke:red,stroke-width:3px",
  ])
    assert.ok(code.split("\n").includes(line), line);
});
