// The yellow button that hides the side panel and brings it back.
import { test, expect } from "./fixtures.js";
import { drawn, openChart } from "./chart.js";

const parts = (page) => ({
  button: page.getByRole("button", { name: "Side panel" }),
  panel: page.locator("#side-panel"),
  stage: page.locator("#chart-stage"),
});
const widthOf = async (element) => (await element.boundingBox()).width;

test("the side panel can be hidden, and stays hidden after a reload", async ({ page }) => {
  await openChart(page);
  const { button, panel, stage } = parts(page);
  await expect(button).toHaveAttribute("aria-expanded", "true");
  const place = await page.locator("#chart").getAttribute("style");

  await button.click();
  await expect(panel).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  expect(await widthOf(stage), "the chart gets the whole width").toBe(1400);
  expect(await page.locator("#chart").getAttribute("style"), "the chart stays put").toBe(place);

  await page.reload();
  await drawn(page);
  await expect(panel).toBeHidden();

  await button.click();
  await expect(panel).toBeVisible();
  await page.reload();
  await drawn(page);
  await expect(panel).toBeVisible();
});

test("a course opens the hidden panel until it is let go", async ({ page }) => {
  await openChart(page);
  const { button, panel, stage } = parts(page);
  await button.click();
  // Under where the panel will open, so that the chart has to make room.
  const box = page.locator('#chart g.node[id*="ECON1101"]');
  const { x, y, width, height } = await box.boundingBox();
  const start = { x: x + width + 30, y: y + height + 30 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 1380 - (x + width), start.y, { steps: 4 });
  await page.mouse.up();
  await expect(panel).toBeHidden();

  await box.click();
  await expect(panel).toContainText("ECON1101");
  const [course, chart] = [await box.boundingBox(), await stage.boundingBox()];
  expect(course.x + course.width).toBeLessThanOrEqual(chart.x + chart.width);

  // Hiding it again keeps the course selected, so its arrows can be followed.
  await button.click();
  await expect(panel).toBeHidden();
  await button.click();
  await expect(panel).toContainText("ECON1101");

  await button.click();
  await box.click();
  await expect(panel).toBeVisible();
  await page.locator("#clear-selection").click();
  await expect(panel).toBeHidden();
});

test("a phone keeps its own way of closing the panel", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await openChart(page);
  const { panel } = parts(page);
  await expect(page.locator("#toggle-panel")).toBeHidden();
  await expect(panel).toBeHidden();
  await page.locator("#show-key").click();
  await expect(panel).toBeVisible();
  await page.locator("#close-panel").click();
  await expect(panel).toBeHidden();

  // Turned on its side, it is wide enough for both.
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(panel).toBeVisible();
  await expect(page.locator("#toggle-panel")).toBeVisible();
});
