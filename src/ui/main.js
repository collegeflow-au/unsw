// Starts the page: connects every button to its action, then draws the chart.
import {
  chooseDegree,
  chooseOption,
  clearSelection,
  copyMermaidCode,
  findCourse,
  keepMovedBoxes,
  markSelected,
  openPlan,
  redraw,
  resetBoxes,
  selectCourse,
  showChain,
  showMessage,
  toggleMajor,
  togglePlanned,
  toggleSwitch,
} from "./actions.js";
import { fitWholeChart, zoomBy } from "./camera.js";
import { setUpMermaid } from "./chart.js";
import { setUpControlsRow } from "./controls-row.js";
import { setUpCourseSearch } from "./course-search.js";
import { renderDegree, setUpDegreePicker } from "./degree-picker.js";
import { byId } from "./dom.js";
import { setUpGestures } from "./gestures.js";
import { rememberFold } from "./fold.js";
import { drawHeaderArt } from "./header-art.js";
import { setUpLook, switchLook } from "./look.js";
import { renderMajors, setUpMajorRow } from "./major-row.js";
import { isOpenOption } from "./minor-box.js";
import { catalogue } from "./page-data.js";
import { setUpPlanTransfer } from "./plan-transfer.js";
import { loadLook, loadMarks } from "./saved-marks.js";
import { closeSidePanel, openSidePanel, renderSidePanel } from "./side-panel.js";
import { renderSwitches } from "./switches.js";
import { restoreView, view } from "./view.js";

const ZOOM_STEP = 1.3;
const NARROW_SCREEN = "(max-width: 820px)"; // as in side-panel.css

const onClick = (id, action) => byId(id).addEventListener("click", () => action());

function pickOnChart(id, box) {
  if (isOpenOption(box, id)) {
    chooseOption(id, box);
    return;
  }
  if (id && catalogue.courses[id]) selectCourse(id);
  else if (!id && view.selected) clearSelection();
}

// The panel's buttons are written anew each time, so one listener serves them all.
function pressInSidePanel(event) {
  const button = event.target.closest("button");
  if (!button) return;
  const { course, mark, addMinor } = button.dataset;
  if (addMinor) toggleMajor(addMinor);
  else if (course) selectCourse(course, { centres: true });
  else if (mark !== undefined) markSelected(mark);
  else if (button.id === "show-chain") showChain(view.selected);
  else if (button.id === "clear-selection") clearSelection();
  else if (button.id === "close-panel") closeSidePanel();
}

function connectControls() {
  setUpDegreePicker(chooseDegree);
  setUpMajorRow(toggleMajor);
  setUpCourseSearch(findCourse);

  onClick("leave-chain", () => showChain(null));
  onClick("zoom-in", () => zoomBy(ZOOM_STEP));
  onClick("zoom-out", () => zoomBy(1 / ZOOM_STEP));
  onClick("zoom-fit", fitWholeChart);
  onClick("show-connected", () => toggleSwitch("showsConnected"));
  onClick("show-honours", () => toggleSwitch("showsHonours"));
  onClick("show-planned", togglePlanned);
  onClick("reset-boxes", resetBoxes);
  onClick("copy-mermaid", copyMermaidCode);
  onClick("dark-mode", switchLook);
  onClick("show-key", () => {
    clearSelection();
    openSidePanel();
  });
  byId("side-panel").addEventListener("click", pressInSidePanel);
  // "toggle" doesn't bubble, so it is caught on its way down.
  byId("side-panel").addEventListener("toggle", rememberFold, true);
  setUpControlsRow();
  setUpGestures({ onPick: pickOnChart, onDrop: keepMovedBoxes });
}

// Boxes are sized to their text, so the fonts have to be there before the first drawing.
async function loadFonts() {
  try {
    await Promise.all(
      ["400 14px Roboto", '700 15px "Roboto Mono"'].map((font) => document.fonts.load(font)),
    );
  } catch {
    // The page still works in the visitor's own fonts.
  }
}

async function start() {
  // First of all: saving a mark writes all of them, so any not loaded yet would be lost.
  loadMarks();
  loadLook();
  setUpLook();
  restoreView();
  drawHeaderArt();
  connectControls();
  renderDegree();
  renderMajors();
  renderSwitches();
  renderSidePanel();
  if (matchMedia(NARROW_SCREEN).matches) closeSidePanel();
  if (!window.mermaid) {
    showMessage("The Mermaid library did not load. Check your connection and reload.");
    return;
  }
  await loadFonts();
  setUpMermaid();
  redraw();
  setUpPlanTransfer(openPlan);
}

start();
