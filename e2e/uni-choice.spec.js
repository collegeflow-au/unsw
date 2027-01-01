// The front page, where a visitor chooses their university. It is published one level above the chart,
// so these tests lay the two out that way.
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { test, expect } from "./fixtures.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test.beforeEach(async ({ context }) => {
  const pages = { "/site/": "home/index.html", "/site/unsw/": "public/index.html" };
  await context.route("**/site/**", (route) => {
    const file = pages[new URL(route.request().url()).pathname];
    return file
      ? route.fulfill({ contentType: "text/html", body: read(file) })
      : route.fulfill({ status: 204 }); // the icons
  });
});

const title = (page) => page.getByRole("heading", { name: "Choose your university" });

test("a new visitor chooses UNSW once, and can come back to choose again", async ({ page }) => {
  await page.goto("/site/");
  await expect(title(page)).toBeVisible();
  await expect(page.getByRole("button", { name: /Macquarie/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Sydney.*Coming soon/ })).toBeDisabled();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole("button", { name: "UNSW Sydney" }).click();
  await expect(page).toHaveURL(/\/site\/unsw\/$/);
  await page.goto("/site/");
  await expect(page).toHaveURL(/\/site\/unsw\/$/);

  await page.getByRole("link", { name: "UNSW: change university" }).click();
  await expect(title(page)).toBeVisible();
});

test("the front page stays light on a device set to dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/site/");
  await expect(page.locator("main")).toHaveCSS("color", "rgb(74, 52, 36)");
});

test("a visitor with saved marks from before goes straight on, and keeps them", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("prereq-marks", '{"ECON1101":"done"}'));
  await page.goto("/site/");
  await expect(page).toHaveURL(/\/site\/unsw\/$/);
  expect(await page.evaluate(() => localStorage.getItem("prereq-marks"))).toBe(
    '{"ECON1101":"done"}',
  );
});

test("a plan's link to the front page is passed on to the chart", async ({ page }) => {
  await page.goto("/site/#plan=1&degree=3543&courses=0");
  await expect(page.locator("#degree-name")).toContainText("3543");
});
