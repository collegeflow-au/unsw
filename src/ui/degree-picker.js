// The degree box in the header. It is a search box until a degree is chosen, then shows that degree
// with a small x. The x brings the search back but leaves the chart alone until another is chosen.
import { findDegrees } from "../logic/degree-search.js";
import { byId, escapeHtml } from "./dom.js";
import { degreeData } from "./page-data.js";
import { setUpSearchBox } from "./search-box.js";
import { chosenDegree, view } from "./view.js";

let isSearching = true;

export function renderDegree() {
  isSearching = !chosenDegree();
  showDegreeOrSearch();
}

function showDegreeOrSearch() {
  byId("degree-chosen").hidden = isSearching;
  byId("degree-input").hidden = !isSearching;
  const degree = chosenDegree();
  byId("degree-name").innerHTML = degree ? `<b>${view.degree}</b> ${escapeHtml(degree.title)}` : "";
}

function writeDegrees(query) {
  const found = findDegrees(degreeData, query);
  if (!found.length)
    return '<p class="search__nothing">No degree matches. Undergraduate degrees at UNSW Canberra and postgraduate degrees aren’t here.</p>';
  return found
    .map(
      ({ code, title, name, units, major }) =>
        `<button class="search__result" data-choice="${code}"><b>${code}</b> ${escapeHtml(title)}<span class="search__detail">${escapeHtml(name)}, ${units} UOC${major ? `, offers ${escapeHtml(major)}` : ""}</span></button>`,
    )
    .join("");
}

export function setUpDegreePicker(onChoose) {
  setUpSearchBox({
    input: byId("degree-input"),
    results: byId("degree-results"),
    writeResults: writeDegrees,
    onChoose,
    opensEmpty: true,
  });
  byId("degree-clear").addEventListener("click", () => {
    isSearching = true;
    showDegreeOrSearch();
    byId("degree-input").focus();
  });
}
