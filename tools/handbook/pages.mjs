// Reads the pages saved by download.mjs into plain records. Everything that depends on how the
// Handbook stores its pages is in here and in structure.mjs.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readTotalUnits } from "./several-terms.mjs";

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  bull: "•",
  middot: "·",
  eacute: "é",
  ge: "≥",
};

const readEntities = (text) =>
  text
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/&#x([\da-f]+);/gi, (_, number) => String.fromCodePoint(parseInt(number, 16)))
    .replace(/&(\w+);/g, (entity, name) => ENTITIES[name] ?? entity);

// "|" separates the parts of a line in our files, so it can't be in the text itself.
const tidy = (text) =>
  readEntities(text)
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/\|/g, "/")
    .replace(/\s+/g, " ")
    .trim();

// HTML as one line of plain text.
export const toText = (html) => tidy((html ?? "").replace(/<[^>]+>/g, " "));

// HTML as separate lines, broken where the page breaks them.
export const toLines = (html) =>
  (html ?? "")
    .replace(/<(?:br|\/p|\/li|\/div|\/tr|\/h\d)\b[^>]*>|\r?\n/gi, "\u0000")
    .replace(/<li\b[^>]*>/gi, "\u0000• ")
    .replace(/<[^>]+>/g, " ")
    .split("\u0000")
    .map(tidy)
    .filter(Boolean);

// The order in which the page shows its parts and their courses.
export const byOrder = (one, other) => Number(one.order || 0) - Number(other.order || 0);

const TERMS = { "Summer Term": "S", "Term 1": "1", "Term 2": "2", "Term 3": "3" };

// "Summer Term, Term 1" as "S1". Calendars our notation has no letter for go in `otherTerms`.
function readTerms(words) {
  const offered = (words ?? "")
    .split(",")
    .map((term) => term.trim())
    .filter(Boolean);
  const letters = offered.map((term) => TERMS[term]).filter(Boolean);
  return {
    terms: [..."S123"].filter((letter) => letters.includes(letter)).join(""),
    otherTerms: offered.filter((term) => !TERMS[term]),
  };
}

const readOwner = (page) => ({
  faculty: tidy(page.parent_academic_org?.value ?? ""),
  school: tidy(page.academic_org?.value ?? ""),
  campus: tidy(page.campus ?? ""),
});

const SAYS_WHO =
  /^(?:this|the) course is only (?:available|open) to |^students (?:need|must have completed) \d/i;

// A few courses say what they ask for in their overview, and have no enrolment rule or one that
// only points there.
function readOverviewRules(page, rules) {
  const lines = toLines(page.description);
  if (/\bcourse overview\b/i.test(rules)) {
    const start = lines.findIndex((line) => /^prerequisite\b.*:$/i.test(line));
    return start < 0 ? [] : lines.slice(start);
  }
  if (toText(rules)) return [];
  return lines.flatMap((line) => line.split(/(?<=\.) /)).filter((line) => SAYS_WHO.test(line));
}

export function readCoursePage(code, page) {
  const rules = (page.enrolment_rules ?? []).map((rule) => rule.description);
  const more = readOverviewRules(page, rules.join(" "));
  const units = Number(page.credit_points);
  const overview = toLines(page.description).flatMap((line) => line.split(/(?<=[.!]) (?=[A-Z])/));
  return {
    code,
    title: tidy(page.title),
    units,
    totalUnits: readTotalUnits({ code, units }, overview),
    ...readTerms(page.offering_detail?.offering_terms),
    wording: [toText(rules.join(" ")), ...more].filter(Boolean).join(" "),
    lines: [...rules.flatMap(toLines), ...more],
    ...readOwner(page),
  };
}

// What the Handbook writes for a degree that ends without an award.
const NO_AWARD = "NAWD - N/A";

export const readHeading = (code, page) => ({
  code,
  title: tidy(page.title),
  units: Number(page.credit_points) || undefined,
  award: (page.hb_awards ?? [])
    .map((award) => tidy(award.award_abbreviation ?? ""))
    .filter((name) => name !== NO_AWARD)
    .join(" / "),
  type: page.subclass?.value ?? "",
  isOpen: page.no_enrolment !== "true",
  ...readOwner(page),
});

// Every saved page of one kind, as [code, page] pairs in order of code.
export function readSavedPages(folder, kind) {
  const place = join(folder, kind);
  if (!existsSync(place)) return [];
  return readdirSync(place)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => [
      file.replace(/\.json$/, ""),
      JSON.parse(readFileSync(join(place, file), "utf8")),
    ]);
}
