// "Find a course": finds any course in the data, on the chart or not.
import { byId, escapeHtml } from "./dom.js";
import { catalogue } from "./page-data.js";
import { setUpSearchBox } from "./search-box.js";

const MOST_RESULTS = 30;

function findCourses(query) {
  const startsWithQuery = (code) => code.toLowerCase().startsWith(query);
  return Object.keys(catalogue.courses)
    .filter((code) => `${code} ${catalogue.courses[code].title}`.toLowerCase().includes(query))
    .sort((a, b) => startsWithQuery(b) - startsWithQuery(a) || (a < b ? -1 : 1))
    .slice(0, MOST_RESULTS);
}

function writeCourses(query) {
  const codes = findCourses(query);
  if (!codes.length) return '<p class="search__nothing">No course matches.</p>';
  return codes
    .map(
      (code) =>
        `<button class="search__result" data-choice="${code}"><b>${code}</b> ${escapeHtml(catalogue.courses[code].title)}</button>`,
    )
    .join("");
}

export const setUpCourseSearch = (onChoose) =>
  setUpSearchBox({
    input: byId("search-input"),
    results: byId("search-results"),
    writeResults: writeCourses,
    onChoose,
  });
