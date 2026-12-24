// The progress bar in the side panel: the units a visitor has marked, out of the degree's.
import { UNITS_PER_COURSE } from "../logic/combination-rules.js";
import { writeFoldAttributes } from "./fold.js";
import { catalogue } from "./page-data.js";
import { getMarks, storageProblem } from "./saved-marks.js";
import { chosenDegree } from "./view.js";

function countUnits() {
  const units = { completed: 0, planned: 0 };
  for (const [code, mark] of Object.entries(getMarks()))
    units[mark === "done" ? "completed" : "planned"] +=
      catalogue.courses[code]?.units ?? UNITS_PER_COURSE;
  return units;
}

function writeBar({ completed, planned }, total) {
  const completedShare = Math.min(100, (completed / total) * 100);
  const plannedShare = Math.min(100 - completedShare, (planned / total) * 100);
  return `<div class="progress__bar" role="img" aria-label="${completed} units completed and ${planned} planned, of ${total}"><i class="progress__completed" style="width:${completedShare}%"></i><i class="progress__planned" style="width:${plannedShare}%"></i></div>`;
}

// The bar, with its count underneath. The "i" beside the count opens what it means.
export function writeProgress() {
  const units = countUnits();
  const total = chosenDegree()?.units;
  const problem = storageProblem();
  return `<div class="progress">
${total ? writeBar(units, total) : ""}
<details class="progress__about" ${writeFoldAttributes("progress")}>
<summary class="progress__count">${units.completed} UOC completed, ${units.planned} UOC planned or being taken${total ? `, out of ${total}` : ""}<span class="progress__info" title="What this counts">i</span></summary>
<p class="side-panel__note">Counts only courses you mark on this chart. myPlan holds your official progress. Your marks, degree, majors, settings and moved boxes are kept in this browser, and nowhere else. To take them to another browser or device, use “Copy my plan” under the chart, which puts all but the moved boxes in a link.</p>
</details>
${problem ? `<p class="side-panel__notice">${problem}</p>` : ""}
</div>`;
}
