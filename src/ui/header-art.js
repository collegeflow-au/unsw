// The thin nested shapes at the right of the header.
import { byId } from "./dom.js";

const SHAPES = 25;
const SPACING = 13;
const CENTRE = { x: 400, y: 70 };
const STRETCH = 1.25; // wider than they are tall
const TILT = 0.35;

function writeHexagon(radius) {
  const points = Array.from({ length: 6 }, (_, corner) => {
    const angle = (corner * Math.PI) / 3 + TILT;
    const x = CENTRE.x + radius * Math.cos(angle) * STRETCH;
    const y = CENTRE.y + radius * Math.sin(angle);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `<polygon points="${points.join(" ")}"/>`;
}

export function drawHeaderArt() {
  const shapes = Array.from({ length: SHAPES }, (_, index) => writeHexagon((index + 1) * SPACING));
  byId("header-art").innerHTML = `<g>${shapes.join("")}</g>`;
}
