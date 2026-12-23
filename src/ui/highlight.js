// How the boxes and arrows look for the visitor's marks, the selected course, and the course being
// pointed at.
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

export function showSelection() {
  const { selected } = view;
  const root = byId("chart");
  const isOnChart = chart.boxes.has(selected);
  root.classList.toggle("chart--selecting", isOnChart);
  root.classList.toggle("chart--all-alternatives", showsAlternatives());
  for (const name of [
    "chart-box--lit",
    "chart-box--selected",
    "chart-arrow--lit",
    "list-box__course--selected",
  ])
    toggleClass(root.querySelectorAll(`.${name}`), name, false);
  if (!isOnChart) return;

  for (const { from, to, element } of arrowsOf(selected)) {
    element.classList.add("chart-arrow--lit");
    element.parentNode.appendChild(element); // drawn over the faded ones
    for (const id of [from, to]) chart.boxes.get(id).element.classList.add("chart-box--lit");
  }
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
