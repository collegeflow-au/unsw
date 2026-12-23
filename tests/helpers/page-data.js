// The data in the built page, for the tests that check what a visitor would see.
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");

export const { degreeData: data, courses } = JSON.parse(
  page.match(/id="chart-data">([\s\S]*?)<\/script>/)[1],
);
