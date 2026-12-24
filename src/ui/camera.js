// Which part of the chart is on screen, and how large.
import { chart } from "./chart.js";
import { byId } from "./dom.js";

const SMALLEST = 0.05;
const LARGEST = 3;
const READABLE = 0.5; // the smallest size the chart opens at
const HEADING_HEIGHT = 44;
const HEADING_INSET = 14;
const EDGE_GAP = 12;
const SPACE_ABOVE = 44; // above the first box, as in logic/layout/layout.js

const camera = { x: 0, y: 0, scale: 1 };

const measureStage = () => byId("chart-stage").getBoundingClientRect();

export const cameraScale = () => camera.scale;

// Has to run after every drawing too, to put its new headings over their levels.
export function applyCamera() {
  const { x, y, scale } = camera;
  byId("chart").style.transform = `translate(${x}px,${y}px) scale(${scale})`;
  // The headings stay at the top, over their levels, and each name stays in sight.
  [...byId("level-headings").children].forEach((heading, index) => {
    const { left, right } = chart.bands[index];
    const start = x + left * scale;
    heading.style.left = `${start}px`;
    heading.style.width = `${(right - left) * scale}px`;
    heading.firstChild.style.left = `${Math.max(HEADING_INSET, HEADING_INSET - start)}px`;
  });
}

function showFrom(scale) {
  camera.scale = scale;
  camera.x = Math.max(12, (measureStage().width - chart.width * scale) / 2);
  camera.y = HEADING_HEIGHT;
  applyCamera();
}

export function fitWholeChart() {
  const { width, height } = measureStage();
  showFrom(Math.min((width - 24) / chart.width, (height - 60) / chart.height, 1));
}

// Fits the width, unless that would make the text too small to read. The first columns of a big
// chart can start far down, so it opens at the first box in sight and not at an empty corner.
export function fitReadably() {
  const { width } = measureStage();
  showFrom(Math.min(1, Math.max((width - 24) / chart.width, READABLE)));
  const inSight = [...chart.boxes.values()].filter(({ x }) => camera.x + x * camera.scale < width);
  const top = Math.min(...inSight.map(({ y, halfHeight }) => y - halfHeight));
  camera.y -= Math.max(0, top - SPACE_ABOVE) * camera.scale;
  applyCamera();
}

export function centreOn(id) {
  const box = chart.boxes.get(id);
  if (!box) return;
  const { width, height } = measureStage();
  if (camera.scale < 0.6) camera.scale = 0.8;
  camera.x = width / 2 - box.x * camera.scale;
  camera.y = height / 2 - box.y * camera.scale;
  applyCamera();
}

// The right edge of the chart's area on the screen.
export const stageEdge = () => measureStage().right;

// Moves the chart left, if it has to, until a box is clear of that edge.
export function bringClearOfEdge(id) {
  const box = chart.boxes.get(id);
  if (!box) return;
  const past = box.element.getBoundingClientRect().right + EDGE_GAP - stageEdge();
  if (past > 0) panBy(-past, 0);
}

export function panBy(across, down) {
  camera.x += across;
  camera.y += down;
  applyCamera();
}

// Zooms around a point on the stage, which is its middle unless given.
export function zoomBy(factor, point) {
  const { width, height } = measureStage();
  const { x, y } = point ?? { x: width / 2, y: height / 2 };
  const scale = Math.min(LARGEST, Math.max(SMALLEST, camera.scale * factor));
  camera.x = x - ((x - camera.x) * scale) / camera.scale;
  camera.y = y - ((y - camera.y) * scale) / camera.scale;
  camera.scale = scale;
  applyCamera();
}

// Where a pointer is, measured from the corner of the stage.
export function pointOnStage(clientX, clientY) {
  const { left, top } = measureStage();
  return { x: clientX - left, y: clientY - top };
}
