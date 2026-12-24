// Pointing at, clicking and dragging on the chart, with a mouse, fingers or the keyboard.
import { cameraScale, panBy, pointOnStage, zoomBy } from "./camera.js";
import { boxIdOf, chart, moveBox } from "./chart.js";
import { byId } from "./dom.js";
import { showPointedAt } from "./highlight.js";

// Moving less than this, in pixels, still counts as a click.
const CLICK_SLACK = 5;
const ZOOM_PER_PIXEL = 0.0015;
const ZOOM_PER_LINE = 0.05; // for mice that report scrolling in lines

function boxUnder(target) {
  const box = target.closest?.("g.node");
  return box ? boxIdOf(box) : null;
}

// The course named under the pointer inside an "Any 1 of" box, or else the box itself.
const idUnder = (target) => target.closest?.("[data-course]")?.dataset.course ?? boxUnder(target);

function zoomWithWheel(event) {
  event.preventDefault();
  const perStep = event.deltaMode ? ZOOM_PER_LINE : ZOOM_PER_PIXEL;
  zoomBy(Math.exp(-event.deltaY * perStep), pointOnStage(event.clientX, event.clientY));
}

// Calls onPick with a course and the box it is in, or with null for a click on the background, and
// onDrop once a dragged box is let go.
export function setUpGestures({ onPick, onDrop }) {
  const stage = byId("chart-stage");
  const pointers = new Map(); // where each finger or the mouse is
  let pressed = null; // the course or box that a click would open
  let grabbed = null; // the box that a drag would move
  let travelled = 0;
  let hasMovedBox = false;

  function drag(across, down) {
    travelled += Math.abs(across) + Math.abs(down);
    if (travelled < CLICK_SLACK) return;
    stage.classList.add("chart-stage--dragging");
    if (!chart.boxes.has(grabbed)) {
      panBy(across, down);
      return;
    }
    moveBox(grabbed, across / cameraScale(), down / cameraScale());
    hasMovedBox = true;
  }

  function pinch(event, before) {
    const [, other] = [...pointers].find(([id]) => id !== event.pointerId);
    const now = { x: event.clientX, y: event.clientY };
    const distanceTo = (point) => Math.hypot(point.x - other.x, point.y - other.y);
    travelled = Infinity; // never a click
    panBy((now.x - before.x) / 2, (now.y - before.y) / 2);
    zoomBy(
      distanceTo(now) / (distanceTo(before) || 1),
      pointOnStage((now.x + other.x) / 2, (now.y + other.y) / 2),
    );
  }

  function release(event) {
    if (!pointers.delete(event.pointerId)) return;
    stage.classList.remove("chart-stage--dragging");
    const isClick = event.type === "pointerup" && !pointers.size && travelled < CLICK_SLACK;
    if (isClick) onPick(pressed, grabbed);
    if (!hasMovedBox || pointers.size) return;
    hasMovedBox = false;
    onDrop();
  }

  stage.addEventListener("wheel", zoomWithWheel, { passive: false });
  stage.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, #chart-controls, #plan-info")) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      travelled = 0;
      pressed = idUnder(event.target);
      grabbed = boxUnder(event.target);
    } else grabbed = null;
  });
  addEventListener("pointermove", (event) => {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    if (pointers.size === 1) drag(event.clientX - before.x, event.clientY - before.y);
    else pinch(event, before);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);

  stage.addEventListener("pointerover", (event) =>
    showPointedAt(idUnder(event.target), pointers.size > 0),
  );
  stage.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const id = idUnder(event.target);
    if (!id) return;
    event.preventDefault();
    onPick(id, boxUnder(event.target));
  });
}
