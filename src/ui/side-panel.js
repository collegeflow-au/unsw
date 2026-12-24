// The panel beside the chart. The yellow button hides it and brings it back.
// On a phone it slides over the bottom of the chart and has its own "Close".
import { writeCourseDetails } from "./course-details.js";
import { byId } from "./dom.js";
import { writeGuide } from "./guide.js";
import { view } from "./view.js";

const CLOSE_BUTTON = '<button id="close-panel" class="side-panel__close">Close</button>';

const narrowScreen = matchMedia("(max-width: 820px)"); // as in side-panel.css

let shownCourse = null;

export function renderSidePanel() {
  const panel = byId("side-panel");
  const { selected, chain } = view;
  // Marking a course keeps your place. Opening another one starts at the top.
  const scroll = shownCourse === selected ? panel.scrollTop : 0;
  shownCourse = selected;
  panel.innerHTML = CLOSE_BUTTON + (selected ? writeCourseDetails(selected) : writeGuide());
  panel.scrollTop = scroll;
  // A course opens a hidden panel only for as long as it is selected.
  if (view.hidesPanel && !selected && !narrowScreen.matches) closeSidePanel();

  byId("chain-notice").hidden = !chain;
  byId("chain-notice-text").textContent = chain ? `Only the ${chain} chain` : "";
  byId("leave-chain").textContent = view.degree ? "Back to all" : "Clear";
}

export const isSidePanelOpen = () => !byId("side-panel").classList.contains("side-panel--closed");

function setOpen(isOpen) {
  byId("side-panel").classList.toggle("side-panel--closed", !isOpen);
  byId("toggle-panel").setAttribute("aria-expanded", isOpen);
  byId("toggle-panel").title = isOpen ? "Hide the side panel" : "Show the side panel";
}

export const openSidePanel = () => setOpen(true);
export const closeSidePanel = () => setOpen(false);

// A phone starts with the panel closed, and a wider screen as the visitor left it. Turning a phone or
// tablet can change one into the other.
export function setUpSidePanel() {
  const start = () => setOpen(Boolean(view.selected) || !(narrowScreen.matches || view.hidesPanel));
  narrowScreen.addEventListener("change", start);
  start();
}
