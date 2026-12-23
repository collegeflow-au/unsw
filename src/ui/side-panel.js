// The panel beside the chart. On a phone it slides over the bottom of the chart and can be closed.
import { writeCourseDetails } from "./course-details.js";
import { byId } from "./dom.js";
import { writeGuide } from "./guide.js";
import { view } from "./view.js";

const CLOSE_BUTTON = '<button id="close-panel" class="side-panel__close">Close</button>';

let shownCourse = null;

export function renderSidePanel() {
  const panel = byId("side-panel");
  const { selected, chain } = view;
  // Marking a course keeps your place. Opening another one starts at the top.
  const scroll = shownCourse === selected ? panel.scrollTop : 0;
  shownCourse = selected;
  panel.innerHTML = CLOSE_BUTTON + (selected ? writeCourseDetails(selected) : writeGuide());
  panel.scrollTop = scroll;

  byId("chain-notice").hidden = !chain;
  byId("chain-notice-text").textContent = chain ? `Only the ${chain} chain` : "";
  byId("leave-chain").textContent = view.degree ? "Back to all" : "Clear";
}

export const openSidePanel = () => byId("side-panel").classList.remove("side-panel--closed");
export const closeSidePanel = () => byId("side-panel").classList.add("side-panel--closed");
