// The shape of an arrow's pieces. Every piece is a curve that leaves and arrives level, so pieces
// join smoothly. A point is { x, y, slope }: slope is only set where a line passes through at an
// angle instead.

const roundToTenth = (value) => Math.round(value * 10) / 10;

// The heights of the two points halfway along that give a curve its shape.
export function shapingHeights(from, to) {
  const half = (to.x - from.x) / 2;
  return [from.y + (from.slope || 0) * half, to.y - (to.slope || 0) * half];
}

export function pointOnCurve(from, to, t) {
  const u = 1 - t;
  const half = (to.x - from.x) / 2;
  const [leaving, arriving] = shapingHeights(from, to);
  const mix = (a, b, c, d) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return {
    x: mix(from.x, from.x + half, to.x - half, to.x),
    y: mix(from.y, leaving, arriving, to.y),
  };
}

function writePiece(from, to) {
  const end = `${roundToTenth(to.x)},${roundToTenth(to.y)}`;
  if (Math.abs(from.y - to.y) < 0.3 && !from.slope && !to.slope) return `L${end}`;
  const half = (to.x - from.x) / 2;
  const [leaving, arriving] = shapingHeights(from, to).map(roundToTenth);
  return `C${roundToTenth(from.x + half)},${leaving} ${roundToTenth(to.x - half)},${arriving} ${end}`;
}

// The SVG path through a list of points.
export function writePath(points) {
  const [start, ...rest] = points;
  const pieces = rest.map((point, index) => writePiece(points[index], point));
  return `M${roundToTenth(start.x)},${roundToTenth(start.y)}${pieces.join("")}`;
}

// One plain curve, for arrows shown on their own.
export function writeDirectPath(from, to) {
  const reach = Math.max(60, Math.abs(to.x - from.x) / 2);
  return `M${from.x},${from.y}C${from.x + reach},${from.y} ${to.x - reach},${to.y} ${to.x},${to.y}`;
}
