// Taking a plan to another browser or device with "Copy my plan" and the link it gives.
import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures.js";
import { addMajor, chooseDegree, chosenMajors, drawn, openPage, press } from "./chart.js";

const saved = (page, name) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), name);
const dialog = (page) => page.locator("#plan-dialog");
const MARKS = { ECON1101: "done", ECON1102: "now", MATH1131: "plan" };

async function mark(page, marks) {
  await page.evaluate((all) => localStorage.setItem("prereq-marks", JSON.stringify(all)), marks);
  await page.reload();
  await drawn(page);
}

async function copyLink(page) {
  await page.locator("#copy-plan").click();
  await expect(dialog(page)).toBeVisible();
  const link = await page.locator("#plan-link").inputValue();
  await page.locator("#plan-dialog-close").click();
  return link;
}

async function makePlan(page) {
  await openPage(page);
  await chooseDegree(page, "3566");
  for (const major of ["PHYSC1", "ECONT1"]) await addMajor(page, major);
  await press(page, "#show-honours");
  await page.locator("#show-planned").click();
  await page.locator("#dark-mode").click();
  await mark(page, MARKS);
}

test("a copied link brings the whole plan to a new device", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await makePlan(page);
  const link = await copyLink(page);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);
  expect(link).toContain("/#plan=1&degree=3566&");

  const there = {
    marks: await saved(page, "prereq-marks"),
    view: await saved(page, "prereq-view"),
  };
  await page.evaluate(() => localStorage.clear()); // as on a device that has never been here
  await page.goto("about:blank");
  await page.goto(link);
  await drawn(page);
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator("#degree-name")).toContainText("3566");
  expect((await chosenMajors(page)).sort()).toEqual(["ECONT1", "PHYSC1", "PHYSGH"]);
  expect(await saved(page, "prereq-marks")).toEqual(there.marks);
  expect(await saved(page, "prereq-view")).toEqual(there.view);
  for (const button of ["#show-honours", "#show-planned", "#dark-mode"])
    await expect(page.locator(button)).toHaveAttribute("aria-pressed", "true");
  expect(page.url(), "a reload must not bring the link's plan back").not.toContain("#");
});

test("a plan already here is replaced only after a yes", async ({ page }) => {
  await openPage(page);
  await chooseDegree(page, "3543");
  await mark(page, MARKS);
  const link = "/#plan=1&degree=3502&majors=FINSA1&done=COMM1100&courses=1";
  // Pasted where the page is already open, which doesn't load it again.
  await page.evaluate((ending) => (location.hash = ending), link.slice(1));
  await expect(dialog(page)).toContainText("The link has: 3502 Commerce");
  await expect(dialog(page)).toContainText(
    "This browser has: 3543 Economics, with 3 marked courses",
  );
  expect((await new AxeBuilder({ page }).include("#plan-dialog").analyze()).violations).toEqual([]);
  await page.keyboard.press("Enter"); // by habit
  await expect(dialog(page)).toBeHidden();
  expect(await saved(page, "prereq-marks")).toEqual(MARKS);
  await expect(page.locator("#degree-name")).toContainText("3543");

  await page.goto("about:blank");
  await page.goto(link);
  await page.locator("#plan-dialog-answer").click();
  await drawn(page);
  await expect(page.locator("#degree-name")).toContainText("3502");
  expect(await chosenMajors(page)).toEqual(["FINSA1"]);
  expect(await saved(page, "prereq-marks")).toEqual({ COMM1100: "done" });

  // The same plan again asks nothing.
  await page.goto("about:blank");
  await page.goto(link);
  await drawn(page);
  await expect(page.locator("#degree-name")).toContainText("3502");
  await expect(dialog(page)).toBeHidden();
});

test("a broken link changes nothing, and unknown courses are named", async ({ page }) => {
  await openPage(page);
  await chooseDegree(page, "3543");
  await page.evaluate(() => (location.hash = "plan=1&degree=3502&done=COMM1100.11"));
  await expect(dialog(page)).toContainText("Part of it is missing");
  await page.locator("#plan-dialog-close").click();
  await expect(page.locator("#degree-name")).toContainText("3543");

  await page.evaluate(() => localStorage.clear());
  await page.goto("about:blank");
  await page.goto("/#plan=1&degree=3543&majors=GONE1&done=ECON1101.9999&courses=2");
  await drawn(page);
  await expect(dialog(page)).toContainText("left out: GONE1, ECON9999.");
  expect(await saved(page, "prereq-marks")).toEqual({ ECON1101: "done" });
});

test("where copying is blocked, the link can still be selected", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("blocked"));
  });
  await openPage(page);
  await page.locator("#copy-plan").click();
  await expect(dialog(page)).toContainText("Nothing to copy yet");
  await page.locator("#plan-dialog-close").click();
  await chooseDegree(page, "3543");
  await page.locator("#copy-plan").click();
  await expect(dialog(page)).toContainText("Your browser blocked copying");
  await page.locator("#plan-link").click();
  const selected = await page
    .locator("#plan-link")
    .evaluate((input) => input.value.slice(input.selectionStart, input.selectionEnd));
  expect(selected).toMatch(/#plan=1&degree=3543&courses=0$/);
});

for (const [device, width] of Object.entries({ computer: 1400, phone: 390 }))
  test(`the "i" says how the link works, in full view on a ${device}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 });
    await openPage(page);
    await chooseDegree(page, "3543");
    const bubble = page.locator("#plan-info");
    await page.locator("#show-plan-info").click();
    await expect(bubble).toContainText("Anyone with the link can see your plan");
    await expect(bubble).toBeInViewport({ ratio: 1 });
    const { x, y, width: across, height } = await bubble.boundingBox();
    const button = await page.locator("#show-plan-info").boundingBox();
    expect(y + height).toBeLessThanOrEqual(button.y);
    expect(x, "off the side of the screen").toBeGreaterThan(8);
    expect(x).toBeLessThan(button.x);
    expect(x + across).toBeGreaterThan(button.x);

    await bubble.click(); // reading it, or selecting its words, keeps it open
    await expect(bubble).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(bubble).toBeHidden();
    await page.locator("#show-plan-info").click();
    await page.locator("#copy-plan").click();
    await expect(bubble).toBeHidden();
    await expect(dialog(page)).toBeVisible();
  });
