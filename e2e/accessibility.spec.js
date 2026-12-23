// The automatic accessibility check (axe). Problems the page already has are listed as "expected
// for now", so the check fails on any NEW one, and also when a listed one is fixed (then delete
// its line, so the list can't go stale).
import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures.js";
import { openChart } from "./chart.js";

// Not caught here: while a course is selected, the other boxes are faded on purpose and are too pale
// to read. The check can't judge text on top of a drawing.
const EXPECTED_FOR_NOW = {
  // To fix: a course box is named "ECON1101 Microeconomics 1" but shows its two parts without a
  // space.
  chart: [
    "label-content-name-mismatch: Elements must have their visible text as part of their accessible name",
  ],
  "course details": [
    "label-content-name-mismatch: Elements must have their visible text as part of their accessible name",
  ],
};

async function expectAccessible(page, screen) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`).sort(), `${screen} screen`).toEqual(
    EXPECTED_FOR_NOW[screen],
  );
}

test("the chart and a course's details have no new accessibility problems", async ({ page }) => {
  await openChart(page);
  await expectAccessible(page, "chart");
  await page.locator("#search-input").fill("ECON1101");
  await page.locator("#search-input").press("Enter");
  await expectAccessible(page, "course details");
  await page.locator("#dark-mode").click();
  await expectAccessible(page, "course details");
  await page.locator("#clear-selection").click();
  await expectAccessible(page, "chart");
});
