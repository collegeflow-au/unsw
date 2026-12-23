// What every browser test starts from. Tests import `test` and `expect` from here instead of from
// "@playwright/test".
//   - Mermaid comes from node_modules (the same pinned version as the page) and Google Fonts are
//     left out, so the tests need no internet and draw the same thing every run;
//   - any other outside address is refused and fails the test;
//   - a watch on the console: any error the page logs fails the test.
import { test as base, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const MERMAID_FILE = new URL("../node_modules/mermaid/dist/mermaid.min.js", import.meta.url);
const { version } = JSON.parse(
  readFileSync(new URL("../node_modules/mermaid/package.json", import.meta.url), "utf8"),
);
const MERMAID_URL = `https://cdn.jsdelivr.net/npm/mermaid@${version}/dist/mermaid.min.js`;

export const test = base.extend({
  // `auto`: runs for every test without being asked for. It covers every tab a test opens.
  setup: [
    async ({ context }, use) => {
      const problems = [];
      context.on("console", (message) => {
        if (message.type() === "error") problems.push(message.text());
      });
      context.on("weberror", (problem) => problems.push(problem.error().message));

      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
        const url = route.request().url();
        if (url === MERMAID_URL)
          return route.fulfill({
            contentType: "text/javascript",
            body: readFileSync(MERMAID_FILE, "utf8"),
          });
        if (url.startsWith("https://fonts.googleapis.com/"))
          return route.fulfill({ contentType: "text/css", body: "" });
        problems.push(`The page asked for an address it shouldn't: ${url}`);
        return route.abort();
      });

      await use();
      expect(problems, "problems while the page ran").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
