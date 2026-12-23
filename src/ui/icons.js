// The status icons, after myPlan's: green tick completed, orange clock taking now, orange calendar
// planned, empty red box still to do, red number for units needed first, red ! for another
// condition. Their colours are in src/styles/icon.css.
import { unitsNeeded } from "../logic/expressions.js";
import { catalogue } from "./page-data.js";
import { markOn } from "./saved-marks.js";

const wrap = (shapes) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${shapes}</svg>`;

const filledBox = (kind) =>
  `<rect class="icon__box icon__box--${kind}" x="1" y="1" width="22" height="22" rx="4"/>`;
const EMPTY_BOX = '<rect class="icon__outline" x="1.8" y="1.8" width="20.4" height="20.4" rx="4"/>';

export const ICONS = {
  done: wrap(`${filledBox("done")}<path class="icon__line icon__line--tick" d="M6 12.5l4 4 8-9"/>`),
  now: wrap(
    `${filledBox("planned")}<circle class="icon__line" cx="12" cy="12" r="6.5"/><path class="icon__line" d="M12 8.3V12l2.4 1.6"/>`,
  ),
  plan: wrap(
    `${filledBox("planned")}<rect class="icon__line" x="6" y="7" width="12" height="11" rx="1.5"/><path class="icon__line" d="M9 5v3M15 5v3M9 13l2 2 4-4"/>`,
  ),
  toDo: wrap(EMPTY_BOX),
  condition: wrap(
    '<circle class="icon__ring" cx="12" cy="12" r="10"/><path class="icon__stem" d="M12 6.5v7"/><circle class="icon__dot" cx="12" cy="17" r="1.4"/>',
  ),
};

export function unitsIcon(units) {
  const size = units > 99 ? " icon__number--long" : "";
  return wrap(`${EMPTY_BOX}<text class="icon__number${size}" x="12" y="16.2">${units}</text>`);
}

// The icon for where a course is up to.
export function iconFor(code) {
  const mark = markOn(code);
  if (mark) return ICONS[mark];
  const course = catalogue.courses[code];
  if (!course || catalogue.isOpenWithCoursesAlone(code)) return ICONS.toDo;
  const units = unitsNeeded(course.prerequisites);
  return units ? unitsIcon(units) : ICONS.condition;
}
