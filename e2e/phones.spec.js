// The page on a phone, and faults that only show on some phones, checked through their causes.
import { test, expect } from "./fixtures.js";
import { chooseDegree, openPage, openView } from "./chart.js";

// Safari's engine, which every browser on an iPhone uses, draws HTML inside an SVG in the drawing's
// top left corner when it has a layer of its own. Chrome doesn't, so this looks for the layers.
test("nothing inside a box on the chart has a layer of its own", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("prereq-marks", JSON.stringify({ ECON1101: "done", ECON1102: "plan" })),
  );
  await openView(page, { degree: "3543", majors: ["FINSA1", "MATHC2"] });
  await page.locator('#chart [id*="flowchart-ECON1101-"]').click();
  const layered = await page.locator("#chart foreignObject *").evaluateAll((elements) => {
    const PLAIN = {
      position: "static",
      opacity: "1",
      transform: "none",
      filter: "none",
      willChange: "auto",
      mixBlendMode: "normal",
    };
    return elements.flatMap((element) => {
      const style = getComputedStyle(element);
      return Object.entries(PLAIN)
        .filter(([property, plain]) => style[property] !== plain)
        .map(([property]) => `${element.getAttribute("class")}: ${property} ${style[property]}`);
    });
  });
  expect([...new Set(layered)]).toEqual([]);
});

test("the boxes can be read in a browser without light-dark()", async ({ page }) => {
  // An unknown name stands in for a browser that has never heard of it.
  await page.route("/", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll("light-dark(", "not-known-yet(");
    await route.fulfill({ response, body });
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await openPage(page);
  await chooseDegree(page, "3543");
  const card = page.locator("#chart .chart-box--course").first();
  await expect(card.locator("> rect")).toHaveCSS("fill", "rgb(255, 255, 255)");
  await expect(card.locator(".course-card")).toHaveCSS("color", "rgb(24, 23, 22)");
  await expect(page.locator("#dark-mode")).toBeHidden();
});

test("a phone has one row of buttons, which scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await openView(page, { degree: "3053", majors: [] });
  const buttons = page.locator("#chart-controls button:visible");
  const SHOWN = [
    "Key",
    "All connected courses",
    "Honours year",
    "Planned courses",
    "Copy my plan",
    "i",
    "Reset boxes",
    "Dark mode",
  ];
  await expect(buttons).toHaveText(SHOWN);
  const tops = await buttons.evaluateAll((all) => all.map((one) => one.getBoundingClientRect().y));
  expect(new Set(tops).size, "rows of buttons").toBe(1);

  const before = await page.locator("#chart").getAttribute("style");
  await page.locator("#dark-mode").click(); // scrolls the row until the button is in sight
  expect(await page.locator("#chart-controls").evaluate((row) => row.scrollLeft)).toBeGreaterThan(
    0,
  );
  expect(await page.locator("#chart").getAttribute("style"), "the chart stays put").toBe(before);

  // One that was left on can still be turned off.
  await page.setViewportSize({ width: 1200, height: 760 });
  await page.locator("#show-alternatives").click();
  await page.setViewportSize({ width: 390, height: 760 });
  await page.locator("#show-alternatives").click();
  await expect(buttons).toHaveText(SHOWN);
});
