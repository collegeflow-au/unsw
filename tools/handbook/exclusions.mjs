// Makes src/degrees/exclusions.txt: the courses on the page that give no credit together, from the
// "exclusion" and "eqivalents" (sic) parts of each Handbook course page.
// Run with: node tools/handbook/exclusions.mjs <folder with the pages>
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readData } from "../read-data.mjs";

const OUTPUT = new URL("../../src/degrees/exclusions.txt", import.meta.url);

const folder = process.argv[2];
if (!folder) throw new Error("Say which folder the Handbook pages are in");
const { data } = readData();
const pairs = new Map(Object.keys(data.courses).map((code) => [code, new Set()]));

for (const code of pairs.keys()) {
  const path = join(folder, "courses", `${code}.json`);
  if (!existsSync(path)) {
    console.log(`No page for ${code}`);
    continue;
  }
  const { exclusion, eqivalents } = JSON.parse(readFileSync(path, "utf8"));
  for (const other of JSON.stringify([exclusion, eqivalents]).match(/\b[A-Z]{4}\d{4}\b/g) ?? []) {
    if (other === code || !pairs.has(other)) continue;
    pairs.get(code).add(other);
    pairs.get(other).add(code);
  }
}

const lines = [...pairs]
  .filter(([, others]) => others.size)
  .sort(([one], [other]) => (one < other ? -1 : 1))
  .map(([code, others]) => `${code}|${[...others].sort().join(" ")}`);
writeFileSync(OUTPUT, `${lines.join("\n")}\n`);
console.log(`Wrote ${lines.length} lines`);
