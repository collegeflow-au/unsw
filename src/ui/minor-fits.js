// How well each minor fits what the visitor has chosen, worked out once for each choice of degree,
// majors and marks, and put in a few words for the lists of minors.
import { UNITS_PER_COURSE } from "../logic/combination-rules.js";
import { fitMinor } from "../logic/minor-fit.js";
import { catalogue, degreeData } from "./page-data.js";
import { getMarks } from "./saved-marks.js";
import { view } from "./view.js";

const known = { key: "", fits: new Map() };

export function fitOf(minor) {
  const { degree, majors } = view;
  const marked = Object.keys(getMarks());
  const key = [degree, ...majors, "marks", ...marked].join(" ");
  if (known.key !== key) Object.assign(known, { key, fits: new Map() });
  if (!known.fits.has(minor)) {
    const { courses } = catalogue;
    known.fits.set(minor, fitMinor(degreeData, { degree, majors, minor, marked, courses }));
  }
  return known.fits.get(minor);
}

export const writeCount = (count) => `${count} course${count === 1 ? "" : "s"}`;

export const isOverDegree = ({ over, levelOne }) => over > 0 || Boolean(levelOne?.isOver);

// The least extra study first.
export const sortByFit = (minors) =>
  minors
    .map((minor) => ({ ...minor, fit: fitOf(minor.code) }))
    .sort(
      (a, b) =>
        a.fit.over - b.fit.over ||
        isOverDegree(a.fit) - isOverDegree(b.fit) ||
        a.fit.added.length - b.fit.added.length,
    );

// "Adds 2 courses, 4 can count twice".
export function describeFit({ picks, added, over, levelOne, clashes }) {
  const shared = picks.length - added.length;
  return [
    added.length ? `Adds ${writeCount(added.length)}` : "Adds no extra courses",
    shared && `${shared} can count twice`,
    over && `about ${over} UOC over your degree`,
    levelOne?.isOver &&
      `${writeCount((levelOne.units - levelOne.most) / UNITS_PER_COURSE)} too many at Level 1`,
    clashes.length && "check a clash",
  ]
    .filter(Boolean)
    .join(", ");
}
