// The before-and-after comparison, for changes that must NOT move anything (such as a refactor):
//   1. npm run drawing:record    before the change: notes where every box and arrow is
//   2. npm run drawing:compare   after it: fails if any box or arrow moved
// The record stays on this computer (.gitignore), because text sizes differ between computers.
import { test, expect } from "./fixtures.js";
import { VIEWS, drawn, openView, press, readDrawing } from "./chart.js";

const asText = ({ boxes, bands, arrows }) => JSON.stringify({ boxes, bands, arrows }, null, 1);

for (const view of VIEWS) {
  const name = view.name.replaceAll(" ", "-");
  test(`${name} is drawn exactly as recorded`, async ({ page }) => {
    await openView(page, view);
    expect.soft(asText(await readDrawing(page))).toMatchSnapshot(`${name}.txt`);
    await press(page, "#show-connected");
    expect.soft(asText(await readDrawing(page))).toMatchSnapshot(`${name}-connected.txt`);
    await press(page, "#show-connected");
    // A chain is the one kind of chart that is laid out around its dotted arrows.
    const code = await page.locator("#chart [data-course]").last().getAttribute("data-course");
    await page.locator("#search-input").fill(code);
    await page.locator("#search-input").press("Enter");
    await drawn(page);
    if (!(await page.locator("#leave-chain").isVisible())) await press(page, "#show-chain");
    expect.soft(asText(await readDrawing(page))).toMatchSnapshot(`${name}-chain.txt`);
  });
}
