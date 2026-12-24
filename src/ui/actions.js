// Everything a visitor can do that changes the view. Each action updates `view` or the saved marks,
// then redraws the parts of the page that depend on it.
import { collectContents } from "../logic/contents.js";
import { writeForCopying } from "../logic/mermaid-source.js";
import { addHonoursYear, keepAllowedMajors, startingMajors } from "../logic/major-choice.js";
import { measureMoves } from "../logic/moved-boxes.js";
import {
  applyCamera,
  bringClearOfEdge,
  centreOn,
  stageEdge,
  fitReadably,
  fitWholeChart,
  panBy,
} from "./camera.js";
import { askMermaid, chart, clearChart, placeDrawing } from "./chart.js";
import { byId } from "./dom.js";
import { renderDegree } from "./degree-picker.js";
import { paintMarks, showSelection } from "./highlight.js";
import { chooseLook } from "./look.js";
import { renderMajors } from "./major-row.js";
import { catalogue, degreeData } from "./page-data.js";
import { markOn, replaceMarks, saveMark, saveMoves, savedMoves } from "./saved-marks.js";
import { closeSidePanel, isSidePanelOpen, openSidePanel, renderSidePanel } from "./side-panel.js";
import { renderSwitches } from "./switches.js";
import {
  changeChoice,
  chosenDegree,
  currentRequirements,
  nameChart,
  rememberView,
  titleOf,
  view,
} from "./view.js";

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export function showMessage(text) {
  byId("chart-message").textContent = text;
  byId("chart-message").hidden = false;
}

function contentsOfView() {
  const { listed, honours, widenCondition } = currentRequirements();
  return collectContents(catalogue, {
    ...view,
    listed: view.showsHonours ? [...listed, ...honours] : listed,
    widenCondition,
  });
}

let latestDrawing = 0;

// Draws the chart for the current view. `keepsPlace` leaves the zoom and position alone.
export async function redraw({ keepsPlace = false } = {}) {
  const drawing = ++latestDrawing;
  showMessage("Drawing the chart");
  await pause(30); // drawing holds up the page, so let the message appear first
  try {
    const contents = contentsOfView();
    const name = nameChart();
    if (!contents.courses.length) {
      clearChart();
      showSelection();
      showMessage(
        view.degree
          ? "Choose a major above to see its courses."
          : "Choose your degree above, or find a course.",
      );
      renderSidePanel();
      return;
    }
    const markup = await askMermaid(contents, `drawing-${drawing}`);
    if (drawing !== latestDrawing) return; // something else was chosen meanwhile
    placeDrawing(markup, contents, { name, moves: savedMoves(name) });
    paintMarks();
    if (keepsPlace) applyCamera();
    else showFromStart();
    showSelection();
    byId("chart-message").hidden = true;
    renderSidePanel();
  } catch (error) {
    console.error(error);
    showMessage("The chart could not be drawn. Try fewer majors, or reload the page.");
  }
}

function showFromStart() {
  if (view.chain) {
    fitWholeChart();
    return;
  }
  fitReadably();
  if (view.selected) centreOn(view.selected);
}

// Opens a course's details. The chart stays as it is, even if the course isn't on it, unless the panel
// was hidden and would open over the course.
export function selectCourse(code, { centres = false } = {}) {
  view.selected = code;
  const edge = stageEdge();
  openSidePanel();
  if (stageEdge() < edge) bringClearOfEdge(code);
  showSelection();
  renderSidePanel();
  if (centres) centreOn(code);
}

// Opens a course from the search. If it isn't on the chart, its own chain is shown.
export async function findCourse(code) {
  selectCourse(code, { centres: true });
  if (!chart.boxes.has(code)) await showChain(code);
}

export function clearSelection() {
  view.selected = null;
  showSelection();
  renderSidePanel();
}

export function markSelected(mark) {
  saveMark(view.selected, mark);
  paintMarks();
  renderSidePanel();
  // A marked option of a minor is drawn as a course of its own.
  const boxes = [...currentRequirements().choiceBoxes.values()];
  if (!boxes.some(({ codes }) => codes.includes(view.selected))) return;
  changeChoice({});
  if (!view.chain) redraw({ keepsPlace: true });
}

const placeOnScreen = (id) => chart.boxes.get(id).element.getBoundingClientRect();

function isInView(id) {
  const stage = byId("chart-stage").getBoundingClientRect();
  const headings = byId("level-headings").getBoundingClientRect();
  const { left, right, top, bottom } = placeOnScreen(id);
  return (
    left >= stage.left && right <= stage.right && top >= headings.bottom && bottom <= stage.bottom
  );
}

// Adds an option of a minor's box to the chart as a planned course, or takes it off again. The box
// stays under the pointer for the next choice, as long as the new course can be seen that way.
export async function chooseOption(code, box) {
  const before = placeOnScreen(box);
  saveMark(code, markOn(code) ? "" : "plan");
  view.selected = null;
  changeChoice({});
  await redraw({ keepsPlace: true });
  if (!chart.boxes.has(box)) return;
  const after = placeOnScreen(box);
  const [across, down] = [before.left - after.left, before.top - after.top];
  const shown = [box, code].filter((id) => chart.boxes.has(id));
  panBy(across, down);
  if (shown.every(isInView)) return;
  panBy(-across, -down);
  if (!shown.every(isInView)) fitWholeChart();
}

// Shows one course's chain on its own, or goes back to the degree with null.
export function showChain(code) {
  view.chain = code;
  renderSwitches();
  return redraw();
}

// Changes the degree or majors, then draws them from the start.
function showChoice(changes) {
  Object.assign(view, { chain: null, selected: null });
  changeChoice(changes);
  rememberView();
  renderMajors();
  renderSwitches();
  redraw();
}

export function chooseDegree(degree) {
  const isNew = degree !== view.degree;
  if (isNew) {
    showChoice({ degree, majors: startingMajors(degreeData.degrees[degree]) });
    byId("major-row").scrollLeft = 0;
  }
  renderDegree();
}

// Puts a plan from a link in the place of this one: see plan-transfer.js.
export function openPlan({ degree, majors, settings, look, marks }) {
  replaceMarks(marks);
  if (look) chooseLook(look);
  showChoice({ ...settings, degree, majors });
  renderDegree();
}

// A major brings the honours year of the same name with it, and takes it away again.
export function toggleMajor(code) {
  const { majors } = view;
  const degree = chosenDegree();
  const alone = majors.filter((major) => major !== code);
  const pair = addHonoursYear(degree, [code], titleOf);
  if (majors.includes(code)) {
    showChoice({ majors: alone.filter((major) => !pair.includes(major)) });
    return;
  }
  const kept = keepAllowedMajors(degree, [...majors, code]);
  showChoice({ majors: keepAllowedMajors(degree, addHonoursYear(degree, kept, titleOf)) });
}

// `name` is "showsConnected" or "showsHonours".
export function toggleSwitch(name) {
  view[name] = !view[name];
  rememberView();
  renderSwitches();
  redraw({ keepsPlace: true });
}

// Nothing on the chart moves, so it isn't drawn again. A selected course would hide the change.
export function togglePlanned() {
  view.showsPlanned = !view.showsPlanned;
  rememberView();
  renderSwitches();
  if (view.showsPlanned) clearSelection();
  else showSelection();
}

// Hides the side panel to give the chart its room, or brings it back. The chart stays where it is.
export function togglePanel() {
  view.hidesPanel = isSidePanelOpen();
  rememberView();
  if (view.hidesPanel) closeSidePanel();
  else openSidePanel();
}

export const keepMovedBoxes = () => saveMoves(chart.name, measureMoves(chart.boxes));

// Puts the boxes of this chart back where the layout had them. Other charts keep theirs.
export function resetBoxes() {
  saveMoves(chart.name, {});
  redraw({ keepsPlace: true });
}

export async function copyMermaidCode() {
  const button = byId("copy-mermaid");
  const styles = getComputedStyle(document.documentElement);
  const colour = (name) => styles.getPropertyValue(`--colour-${name}`).trim();
  const { choiceBoxes } = currentRequirements();
  const code = writeForCopying({ ...contentsOfView(), choiceBoxes }, catalogue, {
    black: colour("black"),
    white: colour("white"),
    yellow: colour("yellow"),
    toDo: colour("to-do"),
  });
  try {
    await navigator.clipboard.writeText(code);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Copy was blocked";
  }
  setTimeout(() => (button.textContent = "Copy Mermaid code"), 1800);
}
