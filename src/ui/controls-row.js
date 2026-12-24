// The row of buttons under the chart, which scrolls sideways when it doesn't fit.
import { byId } from "./dom.js";
import { scrollWithWheel } from "./row-scroll.js";

const SLACK = 1; // a zoomed page can stop a fraction of a pixel short of the end

// The row has no scrollbar, so it fades out at an end that has more.
function showWhereMoreIs() {
  const row = byId("chart-controls");
  const hiddenRight = row.scrollWidth - row.clientWidth - row.scrollLeft;
  row.classList.toggle("chart-controls--more-left", row.scrollLeft > SLACK);
  row.classList.toggle("chart-controls--more-right", hiddenRight > SLACK);
}

// The row is part of the chart's area, where a wheel zooms. It still does when every button fits, and
// so does a pinch on a trackpad, which arrives as Ctrl + wheel.
function scrollOrZoom(event) {
  const row = event.currentTarget;
  if (event.ctrlKey || row.scrollWidth <= row.clientWidth) return;
  event.stopPropagation();
  scrollWithWheel(event);
}

export function setUpControlsRow() {
  const row = byId("chart-controls");
  row.addEventListener("wheel", scrollOrZoom, { passive: false });
  row.addEventListener("scroll", showWhereMoreIs);
  // The buttons are watched too, because "Honours year" comes and goes.
  const watcher = new ResizeObserver(showWhereMoreIs);
  for (const element of [row, ...row.children]) watcher.observe(element);
}
