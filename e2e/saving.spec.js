// What a visitor finds again when they come back: their degree, majors, settings and moved boxes.
// Their marks and chosen look are tested in chart.spec.js.
import { test, expect } from "./fixtures.js";
import {
  addMajor,
  chooseDegree,
  chosenMajors,
  drawn,
  openChart,
  openPage,
  press,
  removeMajor,
} from "./chart.js";

const isOn = (page, selector) => page.locator(selector).getAttribute("aria-pressed");
const boxOf = (page, words) => page.locator("#chart g.node", { hasText: words }).first();

async function reload(page) {
  await page.reload();
  await drawn(page);
}

// Where a box is on the chart, whatever the zoom.
const placeOf = (box) =>
  box.evaluate((element) => {
    const { e: x, f: y } = element.transform.baseVal.consolidate().matrix;
    return { x, y };
  });

async function dragBox(page, box, across, down) {
  const { x, y, width, height } = await box.boundingBox();
  const [middle, centre] = [x + width / 2, y + height / 2];
  await page.mouse.move(middle, centre);
  await page.mouse.down();
  await page.mouse.move(middle + across / 2, centre + down / 2);
  await page.mouse.move(middle + across, centre + down);
  await page.mouse.up();
}

test("the degree, majors and settings are still there after a reload", async ({ page }) => {
  await openPage(page);
  await chooseDegree(page, "3566");
  await addMajor(page, "PHYSC1");
  await addMajor(page, "ECONV1");
  await addMajor(page, "ECONT1");
  await press(page, "#show-honours");
  await press(page, "#show-planned");
  const count = await page.locator("#chart g.node").count();

  await reload(page);
  await expect(page.locator("#degree-name")).toHaveText(
    "3566 Economics / Advanced Science (Honours)",
  );
  expect((await chosenMajors(page)).sort()).toEqual(["ECONT1", "ECONV1", "PHYSC1", "PHYSGH"]);
  expect(await isOn(page, "#show-connected")).toBe("false");
  expect(await isOn(page, "#show-honours")).toBe("true");
  expect(await isOn(page, "#show-planned")).toBe("true");
  await expect(page.locator("#chart g.node")).toHaveCount(count);

  await press(page, "#show-connected");
  await reload(page);
  expect(await isOn(page, "#show-connected")).toBe("true");
});

test('a visitor who left "All alternative arrows" on gets the usual chart back', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "prereq-view",
      JSON.stringify({ degree: "3543", majors: ["FINSA1"], showsAllAlternatives: true }),
    ),
  );
  await page.goto("/");
  await drawn(page);
  const dotted = page.locator("#chart .chart-arrow--alternative");
  expect(await dotted.count()).toBeGreaterThan(0);
  await expect(dotted.filter({ visible: true })).toHaveCount(0);
});

test("moved boxes stay where they were put, on that chart only, until they are reset", async ({
  page,
}) => {
  await openChart(page);
  await page.locator("#zoom-fit").click(); // so that every box can be reached
  const boxes = [page.locator('#chart g.node[id*="ECON1101"]'), boxOf(page, "Any 1 of")];
  const placesNow = () => Promise.all(boxes.map(placeOf));
  const home = await placesNow();
  await dragBox(page, boxes[0], 40, 60);
  await dragBox(page, boxes[1], -20, 50);
  const moved = await placesNow();
  for (const [index, { y }] of moved.entries()) expect(y).toBeGreaterThan(home[index].y + 40);

  const expectPlaces = async (expected, when) => {
    for (const [index, { x, y }] of (await placesNow()).entries()) {
      // Moves are kept in whole units of the drawing.
      expect(Math.abs(x - expected[index].x), when).toBeLessThan(1);
      expect(Math.abs(y - expected[index].y), when).toBeLessThan(1);
    }
  };
  await reload(page);
  await expectPlaces(moved, "after a reload");

  // Another chart has its own places, and this one keeps its own meanwhile.
  await press(page, "#show-connected");
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage["prereq-moves"])))).toEqual([
    "3543 FINSA1",
  ]);
  await press(page, "#show-connected");
  await expectPlaces(moved, "after going to another chart and back");

  await press(page, "#reset-boxes");
  await expectPlaces(home, "after a reset");
  await reload(page);
  await expectPlaces(home, "after a reset and a reload");
});

test("saved settings that make no sense are left out, and the page still opens", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("prereq-marks", "[]");
    localStorage.setItem("prereq-moves", '{"3543":{"ECON1101":["far",null],"ECON1102":7}}');
    localStorage.setItem("prereq-view", window.name || '{"degree":"0000","majors":7}');
  });
  await openPage(page);
  await page.evaluate(() => {
    window.name = '{"degree":"3543","majors":["FINSA1","GONE1",null],"showsConnected":"yes"}';
  });
  await reload(page);
  expect(await chosenMajors(page)).toEqual(["FINSA1"]);
  expect(await isOn(page, "#show-connected")).toBe("false");
  await removeMajor(page, "FINSA1");
  await expect(page.locator('#chart g.node[id*="ECON1101"]')).toBeVisible();
});

test("marks made in two tabs are all kept", async ({ page, context }) => {
  const markCourse = async (tab, code) => {
    await tab.locator("#search-input").fill(code);
    await tab.locator("#search-input").press("Enter");
    await tab.locator('#mark-buttons [data-mark="done"]').click();
  };
  await openChart(page);
  const other = await context.newPage();
  await other.goto("/");
  await drawn(other);
  await markCourse(page, "ECON1101");
  await markCourse(other, "ECON1102");
  await other.locator('#mark-buttons [data-mark=""]').click();
  await markCourse(other, "ECON2101");
  // What one tab saves takes a moment to reach the other.
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("prereq-marks"))))
    .toEqual({ ECON1101: "done", ECON2101: "done" });
});

test("a browser that blocks storage still gets the chart, and is told", async ({ page }) => {
  await page.addInitScript(() => {
    for (const action of ["getItem", "setItem"])
      Storage.prototype[action] = () => {
        throw new Error("blocked");
      };
  });
  await openChart(page);
  await expect(page.locator("#side-panel")).toContainText("Your browser is blocking storage");
});
