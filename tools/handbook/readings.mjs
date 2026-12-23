// The parts of the Handbook that a person has read, because the scripts can't be sure of them. Every
// reading is kept next to the Handbook's exact words, so when UNSW changes the words the reading no
// longer applies and the item is flagged again.
import { readFileSync } from "node:fs";

const FOLDER = new URL("./readings/", import.meta.url);

const readLines = (file) =>
  readFileSync(new URL(file, FOLDER), "utf8")
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("#"));

// "wording|reading" lines. The Handbook's words never hold a "|" (pages.mjs takes them out).
const readPairs = (file) =>
  new Map(
    readLines(file).map((line) => {
      const split = line.indexOf("|");
      return [line.slice(0, split), line.slice(split + 1)];
    }),
  );

// Lines under a "[CODE]" heading, as { CODE: [line, line] }.
function readSections(file) {
  const sections = new Map();
  let lines;
  for (const line of readLines(file)) {
    const [, code] = line.match(/^\[(\w+)\]$/) ?? [];
    if (code) sections.set(code, (lines = sections.get(code) ?? []));
    else lines.push(line);
  }
  return sections;
}

// "from|Handbook's note" and then the rules that say the same in our notation.
function readRules(file) {
  const rules = new Map();
  let from;
  for (const line of readLines(file)) {
    if (line.startsWith("from|")) rules.set(line.slice(5), (from = []));
    else from.push(line);
  }
  return rules;
}

export const readReadings = () => ({
  conditions: readPairs("conditions.txt"),
  choices: readPairs("choices.txt"),
  structures: readSections("structures.txt"),
  rules: readRules("double-degrees.txt"),
});

// Changes the lines of one page as a person read them: "- line" goes, the "+ line"s below it take its
// place, and "ok|flag" settles a flag. When a line is no longer on the page, nothing is changed and
// the page is flagged again.
export function applyReading(reading = [], lines, flags) {
  const result = [...lines];
  const settled = new Set();
  let at = result.length;
  for (const line of reading) {
    const words = line.slice(2);
    if (line.startsWith("ok|")) settled.add(line.slice(3));
    else if (line.startsWith("+ ")) result.splice(at++, 0, words);
    else if (line.startsWith("- ")) {
      at = result.indexOf(words);
      if (at < 0)
        return { lines, flags: [...flags, `Read this page again. It no longer has: ${words}`] };
      result.splice(at, 1);
    } else throw new Error(`Can't read this line in structures.txt: ${line}`);
  }
  return { lines: result, flags: flags.filter((flag) => !settled.has(flag)) };
}
