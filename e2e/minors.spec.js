// Minors on the real page: choosing one, and choosing courses from its boxes.
import { test, expect } from "./fixtures.js";
import {
  addMajor,
  chooseDegree,
  chosenMajors,
  drawn,
  openPage,
  openView,
  press,
  removeMajor,
} from "./chart.js";

const PHYSICS_WITH_MATHEMATICS = { degree: "3566", majors: ["PHYSC1", "MATHC2"] };

const boxes = (page) => page.locator("#chart g.chart-box--choice");
const course = (page, code) => page.locator(`#chart g.chart-box--course[id*="${code}"]`);
const option = (page, code) => boxes(page).locator(`[data-course="${code}"]`);
const edgeOf = (locator) =>
  locator
    .locator("rect")
    .first()
    .evaluate((rect) => {
      const { stroke, strokeWidth } = getComputedStyle(rect);
      return { stroke, strokeWidth };
    });
const colourOf = (page, name) =>
  page.evaluate((token) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, name);

test("the list of minors says what each one adds, the least extra study first", async ({
  page,
}) => {
  await openPage(page);
  await chooseDegree(page, "3566");
  await addMajor(page, "PHYSC1");
  await page.locator('input[data-kind="minor"]').click();
  const results = page.locator("#major-row [data-choice]");
  await expect(results.first()).toContainText("Adds no extra courses");
  await expect(results.filter({ hasText: "Behavioural Economics" })).toContainText(
    "Adds no extra courses",
  );
  await expect(page.locator("#major-row .search__heading")).toHaveText([
    "Science minors (ask UNSW first)",
    "Minors from the Economics degree (ask UNSW first)",
  ]);
  // The same minors are in the side panel, where a click adds one.
  await page.locator("#side-panel summary", { hasText: "Fit in your degree" }).first().click();
  await press(page, '#side-panel [data-add-minor="MATHC2"]');
  expect(await chosenMajors(page)).toEqual(["PHYSC1", "PHYSGH", "MATHC2"]);
  await expect(page.locator("#side-panel .minor-fit")).toContainText("Adds at least 2 courses");
  await removeMajor(page, "MATHC2");
  await expect(boxes(page)).toHaveCount(0);
});

test("a click on an option of a minor puts it on the chart as planned, and another takes it off", async ({
  page,
}) => {
  await openView(page, PHYSICS_WITH_MATHEMATICS);
  await expect(boxes(page)).toHaveCount(3);
  await expect(course(page, "MATH3041")).toHaveCount(0);

  await option(page, "MATH3041").click();
  await drawn(page);
  await expect(course(page, "MATH3041")).toBeVisible();
  await expect(course(page, "MATH3041")).toHaveClass(/chart-box--plan/);
  await expect(boxes(page).filter({ hasText: "so far" })).not.toHaveCount(0);
  const marks = () => page.evaluate(() => JSON.parse(localStorage.getItem("prereq-marks")));
  expect(await marks()).toEqual({ MATH3041: "plan" });

  await page.reload();
  await drawn(page);
  await expect(course(page, "MATH3041")).toBeVisible();

  await option(page, "MATH3041").click();
  await drawn(page);
  await expect(course(page, "MATH3041")).toHaveCount(0);
  expect(await marks()).toEqual({});
});

test("an option the degree already has opens its details instead", async ({ page }) => {
  await openView(page, PHYSICS_WITH_MATHEMATICS);
  await option(page, "MATH2069").click();
  await expect(page.locator("#side-panel")).toContainText("MATH2069");
  expect(await page.evaluate(() => localStorage.getItem("prereq-marks") ?? "{}")).toBe("{}");
});

test("an option can also be chosen from the side panel, with the keyboard alone", async ({
  page,
}) => {
  await openView(page, PHYSICS_WITH_MATHEMATICS);
  const fold = page.locator(".minor-fit summary", { hasText: "Mathematics Electives" });
  await fold.focus();
  await fold.press("Enter");
  await page.locator('.minor-fit [data-course="MATH3041"]').press("Enter");
  await drawn(page);
  await page.locator('#side-panel [data-mark="plan"]').press("Enter");
  await page.locator("#leave-chain").press("Enter");
  await drawn(page);
  await expect(course(page, "MATH3041")).toBeVisible();
});

test("what is there only for a minor has a red outline, until it is marked", async ({ page }) => {
  await openView(page, { degree: "3502", majors: ["FINSA1", "COMMG2"] });
  const red = await colourOf(page, "--colour-to-do");
  const own = await edgeOf(course(page, "COMM2000"));
  const shared = await edgeOf(course(page, "COMM1150"));
  expect(own.stroke).toBe(red);
  expect(shared.stroke).not.toBe(red);
  expect(own.strokeWidth, "as thin as any other course").toBe(shared.strokeWidth);
  expect((await edgeOf(boxes(page).first())).stroke).toBe(red);

  await page.locator("#zoom-fit").click();
  await course(page, "COMM2000").click();
  await page.locator('#side-panel [data-mark="done"]').click();
  await page.locator("#clear-selection").click();
  expect((await edgeOf(course(page, "COMM2000"))).stroke).toBe(
    await colourOf(page, "--colour-done"),
  );
});

test("the side panel gives the limits a minor runs into", async ({ page }) => {
  await openView(page, { degree: "3521", majors: ["ACCTA1", "INFSA2"] });
  await expect(page.locator(".minor-fit")).toContainText("78 UOC of Level 1 courses");
  await removeMajor(page, "INFSA2");
  await addMajor(page, "MARKA2");
  await expect(page.locator(".minor-fit")).toContainText("both ECON1101 and COMM1100");
  await expect(page.locator(".combination-rules")).toContainText("lets COMM1900 stand in for it");
});
