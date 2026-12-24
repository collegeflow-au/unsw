// The chart in a real browser, checked against the design decisions in HANDOVER.md.
import { test, expect } from "./fixtures.js";
import {
  MINOR_VIEWS,
  VIEWS,
  addMajor,
  chooseDegree,
  chosenMajors,
  drawn,
  openChart,
  openPage,
  openView,
  press,
  readDrawing,
  removeMajor,
} from "./chart.js";
import { FACULTY_VIEWS } from "./faculty-views.js";
import { SCIENCE_VIEWS } from "./science-views.js";

const ALL_VIEWS = [...VIEWS, ...SCIENCE_VIEWS, ...FACULTY_VIEWS, ...MINOR_VIEWS];

async function expectTidyDrawing(page) {
  const { boxes, bands, behind } = await readDrawing(page);
  const levels = (await page.locator("#level-headings b").allTextContents()).map((title) =>
    Number(title.match(/Level (\d)/)[1]),
  );
  expect(levels, "level columns run left to right").toEqual([...levels].sort());
  for (const [code, [left, , right]] of Object.entries(boxes)) {
    if (!/^[A-Z]{4}\d{4}$/.test(code)) continue; // an "Any 1 of" box
    const [bandLeft, bandRight] = bands[levels.indexOf(Math.min(4, Number(code[4]) || 1))];
    expect(left, `${code} is in its level's column`).toBeGreaterThanOrEqual(bandLeft);
    expect(right, `${code} is in its level's column`).toBeLessThanOrEqual(bandRight);
  }
  expect(behind, "arrows running behind boxes").toEqual([]);
}

for (const view of ALL_VIEWS)
  test(`${view.name}: courses sit in their level's column and no arrow runs behind a box`, async ({
    page,
  }) => {
    await openView(page, view);
    await expectTidyDrawing(page);
    if (await page.locator("#show-honours").isVisible()) await press(page, "#show-honours");
    await press(page, "#show-connected");
    await expectTidyDrawing(page);
  });

test("the views above cover every degree, major and minor", async ({ page }) => {
  await openPage(page);
  const { degrees, majors } = await page.evaluate(
    () => JSON.parse(document.getElementById("chart-data").textContent).degreeData,
  );
  const covered = (codes) => [...new Set(codes)].sort();
  expect(covered(ALL_VIEWS.map(({ degree }) => degree))).toEqual(Object.keys(degrees).sort());
  // Each of these comes with something else: the only choice in its degree, or its major.
  const startsWith = ["FINSBH", "PHYSGH"];
  const chosen = ALL_VIEWS.flatMap((view) => view.majors);
  expect(covered([...chosen, ...startsWith])).toEqual(Object.keys(majors).sort());
});

test("a new visitor chooses a degree, and the x keeps the chart until another is chosen", async ({
  page,
}) => {
  await openPage(page);
  await expect(page.locator("#major-row")).toBeHidden();
  await page.locator("#degree-input").click();
  await expect(page.locator("#degree-results button")).toHaveCount(173);
  await expect(page.locator("#degree-results button").first()).toHaveText(/^\d{4} /);
  await page.locator("#degree-input").fill("economics advanced science");
  await page.locator("#degree-results button").first().click();
  await drawn(page);
  const name = page.locator("#degree-name");
  await expect(name).toHaveText("3566 Economics / Advanced Science (Honours)");
  await expect(page.locator("#degree-input")).toBeHidden();
  await addMajor(page, "ECONT1");
  await addMajor(page, "ECONV1");
  await addMajor(page, "PHYSC1");

  const box = page.locator('#chart g.node[id*="ECON3209"]');
  await expect(box).toBeVisible();
  await page.locator("#degree-clear").click();
  await expect(page.locator("#degree-input")).toBeFocused();
  await expect(name).toBeHidden();
  await expect(box).toBeVisible();
  expect(await chosenMajors(page)).toEqual(["ECONT1", "ECONV1", "PHYSC1", "PHYSGH"]);

  // Choosing the same one again changes nothing. A different one starts afresh.
  await chooseDegree(page, "3566");
  await expect(box).toBeVisible();
  await chooseDegree(page, "3502");
  await expect(name).toHaveText("3502 Commerce");
  await expect(box).toHaveCount(0);
  expect(await chosenMajors(page)).toEqual([]);
});

test("each half of a degree has a search box for its majors, until it has as many as it allows", async ({
  page,
}) => {
  await openPage(page);
  await chooseDegree(page, "3566");
  const row = page.locator("#major-row");
  await expect(row.locator(".major-row__label")).toHaveText([
    "Economics majors:",
    "Advanced Science majors:",
    "Honours year:",
    "Advanced Science minors:",
  ]);
  expect(await chosenMajors(page)).toEqual([]);
  const input = row.locator('input[data-kind="major"]').first();
  await expect(row.locator('input[data-kind="major"]')).toHaveCount(2);
  await input.click();
  await expect(row.locator("[data-choice]")).toHaveCount(3);
  await input.fill("macro");
  await input.press("Enter");
  await drawn(page);
  expect(await chosenMajors(page)).toEqual(["ECONV1"]);
  await input.click();
  await expect(row.locator("[data-choice]")).toHaveCount(2);
  await row.locator('[data-choice="ECONT1"]').click();
  await drawn(page);
  await expect(row.locator('input[data-kind="major"]')).toHaveCount(1);

  // The x takes a major off at once, and its box is ready for another.
  await expect(page.locator('#chart g.node[id*="ECON3209"]')).toBeVisible();
  await removeMajor(page, "ECONT1");
  expect(await chosenMajors(page)).toEqual(["ECONV1"]);
  await expect(page.locator('#chart g.node[id*="ECON3209"]')).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(row.locator("[data-choice]")).toHaveCount(2);
});

test("a degree that is all in its major asks for one", async ({ page }) => {
  await openPage(page);
  await chooseDegree(page, "3956");
  await expect(page.locator("#chart-message")).toHaveText(
    "Choose a major above to see its courses.",
  );
  await addMajor(page, "MATHU1");
  await expect(page.locator("#chart-message")).toBeHidden();
  await expect(page.locator('#chart g.node[id*="MATH2901"]')).toBeVisible();
});

test("a science major brings its honours year, and takes it away again", async ({ page }) => {
  await openPage(page);
  await chooseDegree(page, "3962");
  await addMajor(page, "PHYSC1");
  expect(await chosenMajors(page)).toEqual(["PHYSC1", "PHYSGH"]);
  await press(page, "#show-honours");
  await expect(page.locator('#chart g.node[id*="PHYS4141"]')).toBeVisible();
  // Another one can be chosen instead, and then the major leaves it alone.
  await removeMajor(page, "PHYSGH");
  await addMajor(page, "MATHTH");
  await removeMajor(page, "PHYSC1");
  expect(await chosenMajors(page)).toEqual(["MATHTH"]);
  await addMajor(page, "MATHJ1");
  await removeMajor(page, "MATHTH");
  await expect(page.locator("#side-panel .side-panel__notice")).toContainText("Honours year");
});

test("majors that don't fit the degree together say so in the side panel", async ({ page }) => {
  await openView(page, { degree: "3970", majors: ["ANATA1"] });
  const notices = page.locator("#side-panel .side-panel__notice");
  await expect(notices).toHaveCount(0);
  await addMajor(page, "CHEMA1");
  await expect(notices).toContainText("about 24 UOC more");
  // Minors are instead of a second major, so their search box goes.
  await expect(page.locator(".major-row__label")).toHaveText(["Science majors:"]);
});

test("on a phone, the whole list of majors is on the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openPage(page);
  await chooseDegree(page, "3521");
  for (const input of await page.locator("#major-row input").all()) {
    await input.click();
    expect((await input.boundingBox()).width).toBeGreaterThan(180);
    const list = page.locator("#major-row .search__results", { has: page.locator("button") });
    const { x, width } = await list.boundingBox();
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(390);
  }
});

test("only the listed courses show, until connected courses are asked for", async ({ page }) => {
  await openPage(page);
  await chooseDegree(page, "3543");
  await addMajor(page, "ECONT1");
  const codes = () =>
    page
      .locator("#chart .chart-box--course .course-card__code")
      .evaluateAll((all) => all.map((code) => code.textContent));
  const listed = await codes();
  // The major's own, and the degree's compulsory ones.
  expect(listed).toEqual(expect.arrayContaining(["ECON3209", "ECON1401"]));
  expect(listed).not.toContain("MATH1231");
  await press(page, "#show-connected");
  expect(await codes()).toEqual(expect.arrayContaining([...listed, "MATH1231"]));
  await press(page, "#show-connected");
  expect(await codes()).toEqual(listed);
});

test("the side panel folds the degree's parts inside each other, with the progress bar at the top", async ({
  page,
}) => {
  await openView(page, { degree: "3566", majors: ["ECONT1"] });
  const panel = page.locator("#side-panel");
  await expect(panel).toContainText("Program 3566, 240 UOC");
  const topOf = async (selector) => (await panel.locator(selector).first().boundingBox()).y;
  expect(await topOf(".progress__bar")).toBeLessThan(await topOf(".combination-rules"));
  const meaning = panel.getByText("Counts only courses you mark on this chart");
  await expect(meaning).toBeHidden();
  await panel.locator(".progress__info").click();
  await expect(meaning).toBeVisible();
  expect(await topOf(".progress__about p")).toBeGreaterThan(await topOf(".progress__bar"));

  // Program, then major, then list, then course.
  await expect(panel.locator(".structure > details > summary")).toHaveText([
    /^3543 Economics\s*96 UOC$/,
    /^3962 Advanced Science \(Honours\)\s*144 UOC$/,
  ]);
  const major = panel.locator('[data-fold="3543"] [data-fold="ECONT1"]');
  await major.locator("summary").first().click();
  const list = major.locator("details").first();
  await expect(list.locator("[data-course]").first()).toBeHidden();
  await list.locator("summary").click();
  await expect(list.locator("[data-course]").first()).toBeVisible();
  await expect(list).toContainText("Take all of these courses.");

  await chooseDegree(page, "3543");
  await expect(panel.locator(".structure > details > summary")).toHaveText([
    /^Disciplinary component\s*96 UOC$/,
  ]);
  await expect(panel).toContainText(
    "The other 48 UOC are general education, free electives or both",
  );
});

test("combination rules show as tags on the chart and as words in the side panel", async ({
  page,
}) => {
  await openView(page, { degree: "3566", majors: ["PHYSC1", "ECONT1", "ECONV1"] });
  const tagsOn = (code) => page.locator(`#chart g.node[id*="${code}"] .course-card__tag`);
  await expect(tagsOn("MATH1141")).toHaveText(["Core: BEc, Physics", "In place of ECON1202"]);
  await expect(tagsOn("ECON2101")).toHaveText([
    "Core: BEc, Econometrics, Macro finance",
    "Shared: 2 can count twice",
  ]);
  await expect(page.locator('#chart g.node[id*="ECON1202"]')).toHaveCount(0);
  const panel = page.locator("#side-panel");
  await expect(panel).toContainText("six courses (36 UOC) of the second major");
  const major = page.locator('[data-fold="ECONV1"]');
  await major.locator("summary").first().click();
  const list = major.locator("details", { has: page.locator('[data-course="ECON3104"]') });
  await list.locator("summary").click();
  await list.locator('[data-course="ECON3104"]').click();
  await expect(panel).toContainText("Elective: Macro finance.");
  // The unfolded parts are still unfolded on the way back.
  await page.locator("#clear-selection").click();
  await expect(list.locator('[data-course="ECON3104"]')).toBeVisible();
});

test("a course that isn't on the chart opens as its own chain, with or without a degree", async ({
  page,
}) => {
  await openPage(page);
  const find = async (code) => {
    await page.locator("#search-input").fill(code);
    await page.locator("#search-input").press("Enter");
    await drawn(page);
  };
  await find("PSYC2001");
  await expect(page.locator("#chain-notice-text")).toHaveText("Only the PSYC2001 chain");
  await expect(page.locator('#chart g.node[id*="PSYC1001"]')).toBeVisible();
  await page.locator("#leave-chain").click();
  await expect(page.locator("#chart-message")).toContainText("Choose your degree");
  await chooseDegree(page, "3543");
  await find("PSYC2001");
  await press(page, "#leave-chain");
  await expect(page.locator('#chart g.node[id*="ECON1401"]')).toBeVisible();
});

test("alternatives are listed in a box, and their dotted arrows show only when asked for", async ({
  page,
}) => {
  await openChart(page);
  await expect(
    page.locator("#chart .list-box__title", { hasText: "Any 1 of" }).first(),
  ).toBeAttached();
  const shown = () =>
    page
      .locator("#chart .chart-arrow--alternative")
      .evaluateAll((all) => all.filter((p) => getComputedStyle(p).display !== "none").length);
  const total = await page.locator("#chart .chart-arrow--alternative").count();
  expect(total).toBeGreaterThan(0);
  expect(await shown()).toBe(0);

  // Pointing at a course that is an alternative somewhere shows its own dotted arrows only.
  const code = (
    await page.locator("#chart .chart-arrow--alternative").first().getAttribute("id")
  ).match(/[A-Z]{4}\d{4}/)[0];
  await page.locator(`#chart g.node[id*="${code}"]`).dispatchEvent("pointerover");
  expect(await shown()).toBeGreaterThan(0);
  expect(await shown()).toBeLessThan(total);

  // A course's own chain shows every one.
  await page.locator("#search-input").fill("FINS3616");
  await page.locator("#search-input").press("Enter");
  await press(page, "#show-chain");
  const inChain = await page.locator("#chart .chart-arrow--alternative").count();
  expect(inChain).toBeGreaterThan(0);
  expect(await shown()).toBe(inChain);
});

test("marks show the myPlan colours and survive a reload, under the same storage name", async ({
  page,
}) => {
  await openChart(page);
  const box = page.locator('#chart g.node[id*="ECON1101"]');
  for (const [mark, colour] of [
    ["now", "rgb(231, 103, 42)"],
    ["plan", "rgb(231, 103, 42)"],
    ["done", "rgb(25, 200, 149)"],
  ]) {
    await page.locator("#search-input").fill("ECON1101");
    await page.locator("#search-input").press("Enter");
    await page.locator(`#mark-buttons [data-mark="${mark}"]`).click();
    await expect(box).toHaveClass(new RegExp(`\\bchart-box--${mark}\\b`));
    await expect(box.locator(".course-card__icon svg rect").first()).toHaveCSS("fill", colour);
  }
  // Renaming this would lose every visitor's marks.
  const saved = await page.evaluate(() => localStorage.getItem("prereq-marks"));
  expect(JSON.parse(saved)).toEqual({ ECON1101: "done" });
  await page.reload();
  await drawn(page);
  await expect(box).toHaveClass(/\bchart-box--done\b/);
});

test("the level headings stay over their levels when the chart is redrawn in place", async ({
  page,
}) => {
  await openChart(page);
  for (const button of ["#reset-boxes", "#show-connected"]) {
    await press(page, button);
    const headings = await page.locator("#level-headings > div").all();
    const levels = await page.locator("#chart .chart__level").all();
    expect(headings.length).toBe(levels.length);
    for (const heading of headings) {
      const name = await heading.textContent();
      const box = await heading.boundingBox();
      const matches = await Promise.all(
        levels.map(async (level) => Math.abs((await level.boundingBox()).x - box.x) < 1),
      );
      expect(matches.filter(Boolean).length, `${name} after ${button}`).toBe(1);
      expect(box.width, `${name} after ${button}`).toBeGreaterThan(100);
    }
  }
});

test("marking a course before the chart has drawn keeps the marks saved earlier", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("prereq-marks", JSON.stringify({ ECON1101: "done" }));
    // Fonts that never arrive, as on a slow connection, so the first drawing hasn't started.
    document.fonts.load = () => new Promise(() => {});
  });
  await page.goto("/");
  await page.locator("#search-input").fill("ECON2101");
  await page.locator("#search-input").press("Enter");
  await page.locator('#mark-buttons [data-mark="plan"]').click();
  const saved = await page.evaluate(() => localStorage.getItem("prereq-marks"));
  expect(JSON.parse(saved)).toEqual({ ECON1101: "done", ECON2101: "plan" });
});

test("dark mode follows the device until it is pressed, then is remembered", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("prereq-marks"))
      localStorage.setItem("prereq-marks", JSON.stringify({ ECON1101: "done" }));
  });
  const LIGHT = "rgb(255, 255, 255)";
  const DARK = "rgb(24, 23, 22)";
  const button = page.locator("#dark-mode");
  const expectLook = async (pressed, colour) => {
    await expect(button).toHaveAttribute("aria-pressed", pressed);
    await expect(page.locator("body")).toHaveCSS("background-color", colour);
  };
  await openChart(page);
  await expectLook("false", LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  await expectLook("true", DARK);
  await button.click();
  await expectLook("false", LIGHT);
  await page.reload();
  await drawn(page);
  await expectLook("false", LIGHT);
  await button.click();
  await expectLook("true", DARK);
  await page.emulateMedia({ colorScheme: "light" });
  await expectLook("true", DARK);
  await expect(page.locator(".list-box__option").first()).toHaveCSS("color", "rgb(246, 245, 242)");
  // The header stays yellow and black in both looks, and the marks aren't touched.
  await expect(page.locator("header")).toHaveCSS("background-color", "rgb(255, 220, 0)");
  const saved = await page.evaluate(() => localStorage.getItem("prereq-marks"));
  expect(JSON.parse(saved)).toEqual({ ECON1101: "done" });
});

test("the page uses UNSW yellow and black, and says it isn't an official UNSW page", async ({
  page,
}) => {
  await openChart(page);
  await expect(page.locator("header")).toHaveCSS("background-color", "rgb(255, 220, 0)");
  await expect(page.locator("header")).toHaveCSS("color", "rgb(24, 23, 22)");
  await expect(page.locator("#side-panel")).toContainText("not an official UNSW page");
});

test("the row of majors scrolls without a visible scrollbar", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await openView(page, { degree: "3521", majors: ["FINSA1", "ECONT1"] });
  const row = page.locator("#major-row");
  await expect(row).toHaveCSS("scrollbar-width", "none");
  await row.hover();
  await page.mouse.wheel(0, 300);
  await expect.poll(() => row.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
});

test("every course that can replace another has its tag, and joins the choice of what it opens", async ({
  page,
}) => {
  await openView(page, { degree: "3566", majors: ["PHYSC1", "ECONV1"] });
  await press(page, "#show-connected");
  for (const code of ["MATH1041", "MATH1231", "MATH1241"])
    await expect(
      page.locator(`#chart g.node[id*="${code}"] .course-card__tag`).last(),
      code,
    ).toHaveText("In place of ECON1203");
  // ECON2107's own page lists MATH1041, but not the other two.
  const choice = page
    .locator("#chart g.chart-box--list", { hasText: "MATH1231 (ask)" })
    .filter({ hasText: "MATH2801" });
  await expect(choice).toHaveCount(1);
  await expect(choice).toContainText("ECON1203");
  await expect(choice).toContainText("MATH1241 (ask)");

  const panel = page.locator("#side-panel");
  await page.locator('#chart g.node[id*="ECON2107"]').click();
  await expect(panel).toContainText("MATH1241 (ask UNSW)");
  await expect(panel).toContainText("check that it lets you in");
  await page.locator('#chart g.node[id*="MATH1041"]').click();
  await expect(panel).toContainText(
    "You already have to take MATH1241, which counts in place of ECON1203 too.",
  );
});

test("the buttons are one row, which a wheel scrolls when they don't fit", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await openView(page, { degree: "3053", majors: [] });
  const row = page.locator("#chart-controls");
  const scrolled = () => row.evaluate((element) => element.scrollLeft);
  const zoom = () => page.locator("#chart").getAttribute("style");
  const tops = await row
    .locator("button:visible")
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().y));
  expect(new Set(tops).size, "rows of buttons").toBe(1);
  await expect(row).toHaveClass("chart-controls chart-controls--more-right");

  const before = await zoom();
  await row.hover();
  await page.mouse.wheel(0, 100);
  await expect.poll(scrolled).toBeGreaterThan(0);
  await expect(row).toHaveClass(/--more-left/);
  await page.mouse.wheel(0, 2000);
  await expect(row).toHaveClass("chart-controls chart-controls--more-left");
  expect(await zoom(), "the chart stays put").toBe(before);

  // The keyboard reaches every button, and brings it into sight.
  await page.locator("#zoom-out").focus();
  await expect.poll(scrolled).toBeLessThan(50);
  await page.locator("#dark-mode").focus();
  await expect(page.locator("#dark-mode")).toBeInViewport({ ratio: 1 });

  // With room for all of them, the wheel zooms as it does on the rest of the chart.
  await page.setViewportSize({ width: 1900, height: 800 });
  await expect(row).toHaveClass("chart-controls");
  await row.hover();
  await page.mouse.wheel(0, 100);
  await expect.poll(zoom).not.toBe(before);
});
