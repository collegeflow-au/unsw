// How the boxes and arrows look for the visitor's marks, the selected course, "Planned courses", and the
// course being pointed at.
import { findArrowsBetween } from "../logic/arrows/arrows-between.js";
import { isChoiceBox } from "../logic/catalogue.js";
import { chart } from "./chart.js";
import { byId, toggleClass } from "./dom.js";
import { iconFor } from "./icons.js";
import { MARKS, markOn } from "./saved-marks.js";
import { showsAlternatives, view } from "./view.js";

// Every place a course is named inside an "Any 1 of" box.
const mentionsOf = (code) => byId("chart").querySelectorAll(`[data-course="${code}"]`);

export function paintMarks() {
  for (const [code, { element, isCourse }] of chart.boxes) {
    if (!isCourse || isChoiceBox(code)) continue;
    const mark = markOn(code);
    for (const kind of Object.keys(MARKS))
      element.classList.toggle(`chart-box--${kind}`, mark === kind);
    toggleClass(mentionsOf(code), "list-box__course--done", mark === "done");
    toggleClass(mentionsOf(code), "list-box__course--planned", mark === "now" || mark === "plan");
    element.querySelector(".course-card__icon").innerHTML = iconFor(code);
  }
}

// The arrows that touch a course, in both directions, following them through "Any 1 of" boxes.
function arrowsOf(code) {
  const found = new Set();
  const follow = (id, near, far) => {
    for (const arrow of chart.arrows)
      if (arrow[near] === id) {
        found.add(arrow);
        if (!chart.boxes.get(arrow[far]).isCourse) follow(arrow[far], near, far);
      }
  };
  follow(code, "from", "to");
  follow(code, "to", "from");
  return found;
}

// Every course with a mark counts, because completed ones are part of the plan too.
const plannedOnChart = () =>
  new Set([...chart.boxes.keys()].filter((id) => !isChoiceBox(id) && markOn(id)));

function lightArrows(arrows) {
  for (const { from, to, element } of arrows) {
    element.classList.add("chart-arrow--lit");
    element.parentNode.appendChild(element); // drawn over the faded ones
    for (const id of [from, to]) chart.boxes.get(id).element.classList.add("chart-box--lit");
  }
}

function showPlanned() {
  const planned = plannedOnChart();
  byId("planned-notice").hidden = planned.size > 0 || !chart.boxes.size;
  if (!planned.size) return; // fading everything would look like a fault
  byId("chart").classList.add("chart--focused");
  for (const code of planned) chart.boxes.get(code).element.classList.add("chart-box--lit");
  lightArrows(findArrowsBetween(planned, chart.arrows, (id) => chart.boxes.get(id).isCourse));
}

// Fades all but the selected course and its arrows. With none selected, "Planned courses" does the
// same for the visitor's own courses.
export function showSelection() {
  const { selected } = view;
  const root = byId("chart");
  const isOnChart = chart.boxes.has(selected);
  root.classList.toggle("chart--focused", isOnChart);
  root.classList.toggle("chart--all-alternatives", showsAlternatives());
  for (const name of [
    "chart-box--lit",
    "chart-box--selected",
    "chart-arrow--lit",
    "list-box__course--selected",
  ])
    toggleClass(root.querySelectorAll(`.${name}`), name, false);
  byId("planned-notice").hidden = true;
  if (!isOnChart) {
    if (view.showsPlanned) showPlanned();
    return;
  }

  lightArrows(arrowsOf(selected));
  chart.boxes.get(selected).element.classList.add("chart-box--lit", "chart-box--selected");
  toggleClass(mentionsOf(selected), "list-box__course--selected", true);
}

let pointedAt = null;
export function showPointedAt(id, isDragging) {
  if (id === pointedAt) return;
  pointedAt = id;
  for (const { element } of chart.arrows) element.classList.remove("chart-arrow--pointed-at");
  if (!id || isDragging) return;
  for (const { element } of arrowsOf(id)) element.classList.add("chart-arrow--pointed-at");
}
