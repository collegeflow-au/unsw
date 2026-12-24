// Shared helpers for the browser tests: opening a view of the chart and reading what was drawn.
import { expect } from "./fixtures.js";

// Waits until the chart has finished drawing. A drawing that fails logs an error, which fails the
// test: see fixtures.js.
export async function drawn(page) {
  const message = page.locator("#chart-message:visible", { hasText: "Drawing the chart" });
  await expect(message).toHaveCount(0, { timeout: 60_000 });
}

// The page as a new visitor sees it, with no degree chosen.
export async function openPage(page) {
  await page.goto("/");
  await expect(page.locator("#chart-message")).toContainText("Choose your degree");
}

export async function chooseDegree(page, name) {
  if (await page.locator("#degree-clear").isVisible()) await page.locator("#degree-clear").click();
  await page.locator("#degree-input").fill(name);
  await page.locator("#degree-input").press("Enter");
  await drawn(page);
}

// Opens the chart on a small view: the economics core, with the finance major.
export async function openChart(page) {
  await openPage(page);
  await chooseDegree(page, "3543");
  await addMajor(page, "FINSA1");
}

export const nameView = ({ degree, majors }) => ({
  degree,
  majors: majors.split(" ").filter(Boolean),
  name: `${degree} ${majors}`.trim(),
});

// Every degree, each with as many majors as it allows. Together they cover every business
// and economics major. The science ones are here with Physics: see science-views.js for the others.
export const VIEWS = [
  { degree: "3502", majors: "ACCTA1 COMMI1" },
  { degree: "3558", majors: "IBUSA1 MGMTH1" },
  { degree: "3554", majors: "MARKB1 FINSA1" },
  { degree: "3565", majors: "" },
  { degree: "3543", majors: "ECONU1 ECONO1" },
  { degree: "3586", majors: "ACTLE1 FINSR1" },
  { degree: "3587", majors: "MATHE1" },
  { degree: "3979", majors: "" },
  { degree: "3964", majors: "" },
  { degree: "3970", majors: "PHYSL1" },
  { degree: "3962", majors: "PHYSC1" },
  { degree: "3521", majors: "COMMG1 MARKA1 ECONT1 ECONU1" },
  { degree: "3584", majors: "INFSG1 COMMJ1" },
  { degree: "3529", majors: "PHYSL1 ECONF1 MARKD1" },
  { degree: "3593", majors: "PHYSC1 MGMTJ1 TABLC1" },
  { degree: "3563", majors: "PHYSL1 ECONT1 ECONU1" },
  { degree: "3566", majors: "PHYSC1 ECONT1 ECONV1" },
  { degree: "3155", majors: "COMPZ1 ACCTA1 FINSA1" },
  { degree: "3588", majors: "ACTLE1 INFSA1 ECONT1 ECONV1" },
  { degree: "3671", majors: "MATHE1 MGMTH1" },
  { degree: "3154", majors: "PHYSL1 COMPZ1 ACCTA1" },
  { degree: "3554", majors: "ACCTB1 COMMJ1" },
  { degree: "3554", majors: "FINSD1 COMMI1" },
  { degree: "3554", majors: "INFSB1 MARKD1" },
].map(nameView);

// Charts with minors, which together cover every minor that can be chosen.
export const MINOR_VIEWS = [
  { degree: "3502", majors: "FINSA1 COMMG2" },
  { degree: "3502", majors: "COMMJ1 INFSA2" },
  { degree: "3543", majors: "ECONT1 MATHD2 MARKD2" },
  { degree: "3543", majors: "ACCTA2 COMMI2" },
  { degree: "3566", majors: "PHYSC1 ECONT1 ECONO2 MATHC2" },
  { degree: "3566", majors: "PHYSC1 FINSA2 MGMTH2" },
  { degree: "3529", majors: "PHYSL1 ECONF1 INFSG2 MATHC2 MATHD2" },
  { degree: "3155", majors: "ACTLE1 ACCTA1 TABLC2" },
  { degree: "3584", majors: "FINSA1 COMMJ2" },
  { degree: "3586", majors: "COMPZ1 FINSR2" },
  { degree: "3588", majors: "ECONV1 IBUSA2" },
  { degree: "3671", majors: "ECONF2" },
  { degree: "3554", majors: "ACCTB1 MARKA2" },
  { degree: "3970", majors: "PHYSL1 MGMTJ2 ECONO2" },
].map(nameView);

export async function openView(page, { degree, majors }) {
  await openPage(page);
  await chooseDegree(page, degree);
  for (const major of majors) await addMajor(page, major);
}

// Finds a major by its code in whichever of the row's search boxes offers it, and clicks it there.
export async function addMajor(page, code) {
  // Some are there already: a degree's only specialisation, or the honours year a major brings.
  if (await page.locator(`#major-row [data-major="${code}"]`).count()) return;
  for (const input of await page.locator("#major-row input").all()) {
    await input.fill(code);
    const result = page.locator(`#major-row [data-choice="${code}"]`);
    if (!(await result.count())) continue;
    await result.click();
    await drawn(page);
    return;
  }
  throw new Error(`No search box offers ${code}`);
}

export const removeMajor = (page, code) => press(page, `#major-row [data-major="${code}"]`);

// The codes of the chosen majors, left to right.
export const chosenMajors = (page) =>
  page
    .locator("#major-row [data-major]")
    .evaluateAll((buttons) => buttons.map(({ dataset }) => dataset.major));

// Clicks a button that redraws the chart, and waits for the new drawing.
export async function press(page, selector) {
  await page.locator(selector).click();
  await drawn(page);
}

// Where everything is: { boxes: {id: [left, top, right, bottom]}, bands: [[left, right]],
// arrows: {name: path}, behind: ["A>B behind C"] } in the drawing's own units.
export function readDrawing(page) {
  return page.evaluate(() => {
    const nameOf = (node) => node.id.replace(/^.*flowchart-/, "").replace(/-\d+$/, "");
    const boxes = {};
    for (const node of document.querySelectorAll("#chart g.node")) {
      const [x, y] = node
        .getAttribute("transform")
        .match(/-?[\d.]+/g)
        .map(Number);
      const { width, height } = node.getBBox();
      boxes[nameOf(node)] = [x - width / 2, y - height / 2, x + width / 2, y + height / 2];
    }
    const bands = [...document.querySelectorAll("#chart .chart__level")]
      .map((band) => [Number(band.getAttribute("x")), Number(band.getAttribute("width"))])
      .map(([left, width]) => [left, left + width])
      .sort((a, b) => a[0] - b[0]);

    const places = Object.entries(boxes);
    const arrows = {};
    const behind = new Set();
    const STEP = 3; // how far apart the points checked along each arrow are
    // Points along an arrow, never further apart than STEP. Worked out here because the browser's own
    // getPointAtLength is slow enough on the largest charts to run a test out of time.
    function pointsAlong(description) {
      const points = [];
      let start = null;
      for (const [, command, numbers] of description.matchAll(/([A-Z])([^A-Z]*)/g)) {
        const values = numbers.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
        if (values.length !== { M: 2, L: 2, C: 6 }[command])
          throw new Error(`An arrow has a step this can't follow: ${command}${numbers}`);
        const end = values.slice(-2);
        if (command !== "M") {
          // A straight line is a curve whose handles are at its ends.
          const handles = command === "C" ? [values.slice(0, 2), values.slice(2, 4)] : [start, end];
          const corners = [start, ...handles, end];
          const sides = [0, 1, 2].map((side) =>
            Math.hypot(...[0, 1].map((axis) => corners[side + 1][axis] - corners[side][axis])),
          );
          // A curve never moves faster than three times its longest side.
          const count = Math.max(1, Math.ceil((3 * Math.max(...sides)) / STEP));
          for (let index = 0; index <= count; index += 1) {
            const after = index / count;
            const before = 1 - after;
            const shares = [
              before ** 3,
              3 * before ** 2 * after,
              3 * before * after ** 2,
              after ** 3,
            ];
            const along = (axis) =>
              shares.reduce((sum, share, corner) => sum + share * corners[corner][axis], 0);
            points.push([along(0), along(1)]);
          }
        }
        start = end;
      }
      return points;
    }
    const EDGE = 1; // touching a box's border by a hair isn't running behind it
    for (const path of document.querySelectorAll("#chart path.flowchart-link")) {
      const name = path.id.replace(/^.*?L_/, "").replace(/_\d+$/, "");
      arrows[name] = path.getAttribute("d");
      if (getComputedStyle(path).display === "none") continue;
      for (const [x, y] of pointsAlong(arrows[name])) {
        for (const [id, [left, top, right, bottom]] of places)
          if (x > left + EDGE && x < right - EDGE && y > top + EDGE && y < bottom - EDGE)
            behind.add(`${name.replace("_", " to ")} runs behind ${id}`);
      }
    }
    return { boxes, bands, arrows, behind: [...behind].sort() };
  });
}
