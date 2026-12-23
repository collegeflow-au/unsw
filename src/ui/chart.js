// The drawing itself. Mermaid makes the boxes and arrows, src/logic/layout works out where the boxes
// go, and src/logic/arrows draws every arrow again to suit.
import { buildNets, isNetAffected, routeNet } from "../logic/arrows/nets.js";
import { isChoiceBox } from "../logic/catalogue.js";
import { layOutChart } from "../logic/layout/layout.js";
import { nameBoxes } from "../logic/moved-boxes.js";
import { writeForDrawing } from "../logic/mermaid-source.js";
import { LEVEL_NAMES } from "../logic/levels.js";
import { byId } from "./dom.js";
import { labelCourse, labelList } from "./labels.js";
import { catalogue } from "./page-data.js";
import { currentRequirements, showsAlternatives } from "./view.js";

const SVG = "http://www.w3.org/2000/svg";
const ALTERNATIVE_COLOURS = 8; // --colour-alternative-1 to -8 in tokens.css

const EMPTY = { name: "", boxes: new Map(), arrows: [], bands: [], width: 1, height: 1 };

// What is on the chart now.
//   name: from nameChart in view.js
//   boxes: a Map from id to { element, isCourse, name, home, x, y, halfWidth, halfHeight }, where
//     home is the place the layout chose
//   arrows: [{ from, to, kind, element }]
//   bands: [{ level, left, right }], the strips behind the levels
export const chart = { ...EMPTY };

// What the arrows were routed from, kept so that a dragged box can have its arrows drawn again.
const routing = { trunks: new Map(), movedBoxes: new Set(), areas: new Map() };

export function setUpMermaid() {
  window.mermaid.initialize({
    startOnLoad: false,
    securityLevel: "loose",
    maxTextSize: 900000,
    maxEdges: 9000,
    theme: "base",
    themeVariables: { fontFamily: "Roboto, Arial, sans-serif", fontSize: "15px" },
    flowchart: {
      htmlLabels: true,
      curve: "basis",
      nodeSpacing: 16,
      rankSpacing: 70,
      wrappingWidth: 260,
      padding: 0,
    },
  });
}

// Mermaid names a box "...flowchart-ECON1101-12".
export const boxIdOf = (element) => element.id.replace(/^.*flowchart-/, "").replace(/-\d+$/, "");

function readBox(element) {
  const id = boxIdOf(element);
  const isCourse = catalogue.canBeDrawn(id);
  const isCard = isCourse && !isChoiceBox(id);
  const { width, height } = element.getBBox();
  element.classList.add("chart-box", isCard ? "chart-box--course" : "chart-box--list");
  element.classList.toggle("chart-box--minor", currentRequirements().minorOnly.has(id));
  element.classList.toggle("chart-box--choice", isChoiceBox(id));
  if (isCard) {
    element.setAttribute("tabindex", "0");
    element.setAttribute("role", "button");
    element.setAttribute("aria-label", `${id} ${catalogue.courses[id]?.title ?? ""}`);
  }
  return [id, { element, isCourse, x: 0, y: 0, halfWidth: width / 2, halfHeight: height / 2 }];
}

// Mermaid names an arrow "...L_ECON1101_ECON2101_0".
function readArrows(svg, arrows) {
  const elements = new Map();
  for (const element of svg.querySelectorAll("path.flowchart-link"))
    elements.set(element.id.replace(/^.*?L_/, "").replace(/_\d+$/, ""), element);
  return arrows.map(({ from, to, kind }) => {
    const element = elements.get(`${from}_${to}`);
    element.classList.add("chart-arrow", `chart-arrow--${kind}`);
    return { from, to, kind, element };
  });
}

// Gives each course's dotted arrows a colour of their own, so they can be told apart.
function colourAlternatives(arrows) {
  const alternatives = arrows.filter(({ kind }) => kind === "alternative");
  const sources = [...new Set(alternatives.map(({ from }) => from))].sort();
  for (const { from, element } of alternatives) {
    const number = (sources.indexOf(from) % ALTERNATIVE_COLOURS) + 1;
    element.style.setProperty("--alternative-colour", `var(--colour-alternative-${number})`);
  }
}

function drawBands(svg, bands, height) {
  for (const { left, right } of bands) {
    const band = document.createElementNS(SVG, "rect");
    band.setAttribute("class", "chart__level");
    band.setAttribute("x", left);
    band.setAttribute("y", 0);
    band.setAttribute("width", right - left);
    band.setAttribute("height", height);
    svg.insertBefore(band, svg.firstChild);
  }
  byId("level-headings").innerHTML = bands
    .map(
      ({ level }) =>
        `<div class="level-headings__level"><b class="level-headings__name">${LEVEL_NAMES[level]}</b></div>`,
    )
    .join("");
}

const placeBox = ({ element, x, y }) => element.setAttribute("transform", `translate(${x},${y})`);

function drawNet(net) {
  const { paths, area } = routeNet(net, {
    boxes: chart.boxes,
    trunks: routing.trunks,
    movedBoxes: routing.movedBoxes,
    showsAlternatives: showsAlternatives(),
  });
  routing.areas.set(net.id, area);
  for (const [arrow, path] of paths) arrow.element.setAttribute("d", path);
}

const currentNets = () =>
  buildNets({
    boxes: chart.boxes,
    arrows: chart.arrows,
    showsAlternatives: showsAlternatives(),
  });

export function clearChart() {
  byId("chart").innerHTML = "";
  byId("level-headings").innerHTML = "";
  Object.assign(chart, EMPTY);
}

// Asks Mermaid for the drawing. This is the slow part, and it doesn't touch the page.
export async function askMermaid(contents, drawingId) {
  const source = writeForDrawing(contents, { labelCourse, labelList });
  const { svg } = await window.mermaid.render(drawingId, source);
  return svg;
}

// Puts the boxes where the layout says, or as far from there as the visitor moved them before.
function placeBoxes(positions, contents, moves) {
  const names = nameBoxes(contents);
  const movedBoxes = new Set();
  for (const [id, home] of positions) {
    const box = chart.boxes.get(id);
    const name = names.get(id);
    const [across, down] = moves[name] ?? [0, 0];
    Object.assign(box, { name, home, x: home.x + across, y: home.y + down });
    placeBox(box);
    if (across || down) movedBoxes.add(id);
  }
  return movedBoxes;
}

// `moves` are the boxes moved earlier on the chart of this name: see logic/moved-boxes.js.
export function placeDrawing(markup, contents, { name, moves }) {
  byId("chart").innerHTML = markup;
  const svg = byId("chart").querySelector("svg");
  chart.boxes = new Map([...svg.querySelectorAll("g.node")].map(readBox));
  chart.arrows = readArrows(svg, contents.arrows);

  const { positions, bands, trunks, width, height } = layOutChart({
    boxes: chart.boxes,
    arrows: chart.arrows,
    courses: contents.courses,
    showsAlternatives: showsAlternatives(),
  });
  Object.assign(chart, { name, bands, width, height });
  const movedBoxes = placeBoxes(positions, contents, moves);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);
  drawBands(svg, bands, height);

  Object.assign(routing, { trunks, movedBoxes, areas: new Map() });
  currentNets().forEach(drawNet);
  colourAlternatives(chart.arrows);
}

// After a drag, only the arrows that touch the box or pass near it are drawn again, once a frame.
let waiting = null;
function redrawArrowsNear(id) {
  routing.movedBoxes.add(id);
  if (waiting) {
    waiting.add(id);
    return;
  }
  waiting = new Set([id]);
  requestAnimationFrame(() => {
    const moved = [...waiting].filter((box) => chart.boxes.has(box));
    waiting = null;
    for (const net of currentNets()) {
      const area = routing.areas.get(net.id);
      const isAffected = moved.some((box) => isNetAffected(net, area, box, chart.boxes.get(box)));
      if (isAffected) drawNet(net);
    }
  });
}

export function moveBox(id, across, down) {
  const box = chart.boxes.get(id);
  box.x += across;
  box.y += down;
  placeBox(box);
  redrawArrowsNear(id);
}
