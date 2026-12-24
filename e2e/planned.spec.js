// "Planned courses": all but the marked courses fade, and every arrow between those shows.
import { test, expect } from "./fixtures.js";
import { drawn, openChart, press, readDrawing } from "./chart.js";

const button = "#show-planned";
const boxOf = (page, code) => page.locator(`#chart g.node[id*="flowchart-${code}-"]`);
const expectFaded = (page, code) => expect(boxOf(page, code)).toHaveCSS("opacity", "0.2");
const expectBright = (page, code) => expect(boxOf(page, code)).toHaveCSS("opacity", "1");

const saveMarks = (page, marks) =>
  page.addInitScript((saved) => {
    if (!localStorage.getItem("prereq-marks"))
      localStorage.setItem("prereq-marks", JSON.stringify(saved));
  }, marks);

// The arrows that show and aren't faded, as "ECON1101_J1".
const brightArrows = (page) =>
  page.locator("#chart .chart-arrow--lit").evaluateAll((all) =>
    all
      .filter((arrow) => getComputedStyle(arrow).display !== "none")
      .map((arrow) => arrow.id.replace(/^.*?L_/, "").replace(/_\d+$/, ""))
      .sort(),
  );

test("only marked courses stay bright, with the arrows between them, and nothing moves", async ({
  page,
}) => {
  const MARKS = { ECON1101: "done", ECON1102: "now", ECON2101: "plan", ECON2102: "plan" };
  await saveMarks(page, MARKS);
  await openChart(page);
  const before = await readDrawing(page);
  await page.locator(button).click();
  await expect(page.locator(button)).toHaveAttribute("aria-pressed", "true");
  for (const code of Object.keys(MARKS)) await expectBright(page, code);
  await expectFaded(page, "FINS2624");

  // Every link between two marked courses is there, and nothing that leads elsewhere.
  const isCourse = (id) => /^[A-Z]{4}\d{4}$/.test(id);
  const links = Object.keys(before.arrows).map((name) => name.split("_"));
  const isLinked = (list) =>
    links.some(([from, to]) => to === list && MARKS[from]) &&
    links.some(([from, to]) => from === list && MARKS[to]);
  const expected = links
    .filter((ends) => ends.every((id) => (isCourse(id) ? MARKS[id] : isLinked(id))))
    .map((ends) => ends.join("_"))
    .sort();
  expect(expected.some((name) => /_J\d/.test(name))).toBe(true);
  expect(await brightArrows(page)).toEqual(expected);
  const after = await readDrawing(page);
  expect(after.boxes).toEqual(before.boxes);
  expect(after.arrows).toEqual(before.arrows);

  await page.locator(button).click();
  await expectBright(page, "FINS2624");
  expect(await brightArrows(page)).toEqual([]);
});

test("a clicked course shows its own arrows, and closing it goes back to the planned ones", async ({
  page,
}) => {
  await saveMarks(page, { ECON1101: "done" });
  await openChart(page);
  await boxOf(page, "ECON1101").click();
  await page.locator(button).click(); // closes the course, which would hide the change
  await expect(page.locator("#clear-selection")).toHaveCount(0);
  await expectFaded(page, "ECON1102");
  // The search brings the box into the middle, clear of the buttons.
  await page.locator("#search-input").fill("ECON1102");
  await page.locator("#search-input").press("Enter");
  await expectBright(page, "ECON1102");
  await page.locator('#mark-buttons [data-mark="plan"]').click();
  await page.locator("#clear-selection").click();
  await expectBright(page, "ECON1101");
  await expectBright(page, "ECON1102");
  await expectFaded(page, "FINS2624");

  // It stays on for another chart, and after a reload.
  await press(page, "#show-connected");
  await expectFaded(page, "FINS2624");
  await page.reload();
  await drawn(page);
  await expect(page.locator(button)).toHaveAttribute("aria-pressed", "true");
  await expectBright(page, "ECON1102");
  await expectFaded(page, "FINS2624");
});

test("with nothing marked, the chart stays bright and says what to do", async ({ page }) => {
  await openChart(page);
  const notice = page.locator("#planned-notice");
  await expect(notice).toBeHidden();
  await page.locator(button).click();
  await expect(notice).toContainText("Click one to mark it as planned");
  await expectBright(page, "ECON1101");
  await boxOf(page, "ECON1101").click();
  await expect(notice).toBeHidden();
  await page.locator('#mark-buttons [data-mark="plan"]').click();
  await page.locator("#clear-selection").click();
  await expect(notice).toBeHidden();
  await expectBright(page, "ECON1101");
  await expectFaded(page, "ECON1102");
});
