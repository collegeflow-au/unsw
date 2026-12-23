// The lines for the files about degrees, majors and minors. README.md describes their format, and
// src/logic/degree-files.js on the page's side reads it.
import { readRange } from "./choices.mjs";
import { applyReading } from "./readings.mjs";
import { readStructure } from "./structure.mjs";

const COURSE_OR_MAJOR = /\b[A-Z]{4}\d{4}\b|\b[A-Z]{5}\d\b/;

const writeLine = ({ kind, units, name, codes, words }) =>
  codes ? [kind, units, name, codes.join(" ")].join("|") : `note|${words}`;
const isList = (line) => !line.startsWith("note|");
const codesOf = (line) => line.split("|")[3].split(" ");

// Two notes are the same when they hold the same words, in whatever order.
const keyOf = (line) =>
  line
    .toLowerCase()
    .split(/[^a-z\d]+/)
    .sort()
    .join(" ");

// Leaves out the courses that UNSW lists but no longer has a page for.
function keepOffered(lines, offeredSet) {
  return lines
    .map((line) =>
      line.codes ? { ...line, codes: line.codes.filter((code) => offeredSet.has(code)) } : line,
    )
    .filter((line) => !line.codes || line.codes.length);
}

// One page as lines of text. `flags` are what a person still has to read.
export function readPage(item, { library, flag }) {
  const flags = [];
  const parts = readStructure(item, item.page, library, (kind, words) =>
    kind === "unknown" ? flag(item, "gap", words) : flags.push(words),
  ).map((part) => {
    const lines = keepOffered(part.lines, library.offeredSet).map(writeLine);
    return { ...part, lines, outside: part.outside.map(writeLine) };
  });
  return { ...item, parts, flags };
}

// Applies a person's reading to the part that holds a page's own lines, and to its notes.
function settle(read, { readings, flag }) {
  const own = read.parts.find(({ program }) => program === read.code) ?? { lines: [], outside: [] };
  const reading = readings.structures.get(read.code);
  const { lines, flags } = applyReading(reading, [...own.outside, ...own.lines], read.flags);
  own.outside = own.outside.filter((line) => lines.includes(line));
  own.lines = lines.filter((line) => !own.outside.includes(line));
  flags.forEach((words) => flag(read, "structure", words));
  return read;
}

// "Electives: 24 UOC in all." is finer print for the list called Electives, so it goes at the end of
// that list's line.
export function placeFinePrint(lines) {
  const lists = lines.filter(isList).map((line) => ({ line, name: line.split("|")[2], words: [] }));
  const notes = [];
  for (const line of lines.filter((each) => !isList(each))) {
    const words = line.replace(/^note\|/, "");
    const list = lists.findLast(({ name }) => words.startsWith(`${name}: `));
    if (list) list.words.push(words.slice(list.name.length + 2));
    else notes.push(line);
  }
  return [
    ...lists.map(({ line, words }) => [line, ...(words.length ? [words.join(" ")] : [])].join("|")),
    ...notes,
  ];
}

// ---------- Majors and minors ----------

// An honours year is marked, because the page shows it only when asked. Engineering calls its whole
// four years honours, and those aren't.
const isHonoursYear = ({ type, units }) => type === "honours" && units <= 48;

export function writeSpecialisation(item, context) {
  const { code, title, units, parts } = settle(readPage(item, context), context);
  const mark = (line) => (isHonoursYear(item) && isList(line) ? `honours-${line}` : line);
  const lines = placeFinePrint(parts.flatMap((part) => [...part.lines, ...part.outside])).map(mark);
  return [`[${code}] ${title}|${title}|${units ?? ""}`, ...lines, ""];
}

// ---------- Degrees ----------

// "3502|Commerce majors|1-2|ACCTA1 ECONO1" lines, for the majors or for the minors on offer.
function writeChoices(read, isMinor, { readings, listed, flag }) {
  const lines = [];
  for (const { program, lines: own, choices } of read.parts) {
    const offers = [];
    for (const { name, words, items } of choices) {
      const codes = items.filter((item) => item.isMinor === isMinor).map((item) => item.code);
      const range = readRange(words || `${program} ${name}`, readings.choices);
      if (!codes.length) continue;
      if (!range) flag(read, "choice", `How many can be chosen? ${name}: ${words}`);
      const { least, most } = range ?? { least: 0, most: 1 };
      const kept = codes.filter((code) => listed.has(code));
      if (kept.length < codes.length)
        flag(
          read,
          "gap",
          `No 2027 page for ${codes.filter((code) => !listed.has(code)).join(" ")}`,
        );
      if (kept.length) offers.push([program, name, `${least}-${most}`, kept.join(" ")].join("|"));
    }
    const isAlone = read.parts.length === 1;
    const isPart = isAlone || own.some(isList) || choices.length || program !== read.code;
    if (offers.length) lines.push(...offers);
    else if (!isMinor && isPart) lines.push(program);
  }
  return lines;
}

// How one side of a double degree differs from the same degree taken alone.
function compareSides(double, part, single, flag) {
  const alone = single.lines.filter(isList);
  const together = part.lines.filter(isList);
  const inDouble = new Set(together.flatMap(codesOf));
  const inSingle = new Set(alone.flatMap(codesOf));
  const dropped = [...inSingle].filter((code) => !inDouble.has(code));
  const added = [...inDouble].filter((code) => !inSingle.has(code));
  if (added.length)
    flag(
      double,
      "structure",
      `${part.program} lists ${added.join(" ")} here but not as a single degree`,
    );
  return dropped.length
    ? [
        `drop|degree:${double.code}|${part.program}|${dropped.join(" ")}|The Handbook leaves these out of this double degree.`,
      ]
    : [];
}

// A note that belongs to one exact degree: as rules when a person has read it, else in words.
function writeOwnNote(read, line, isDouble, { readings, flag }) {
  const words = line.replace(/^note\|/, "");
  const asIs = `note|degree:${read.code}|${words}`;
  const rules = readings.rules.get(words);
  if (rules)
    return rules.map((rule) =>
      rule === "keep" ? asIs : rule.replaceAll("degree:*", `degree:${read.code}`),
    );
  if (isDouble && COURSE_OR_MAJOR.test(words))
    flag(read, "note", `This note may change the lists: ${words}`);
  return [asIs];
}

// The rules for one degree page: what differs from its single degrees, and its own notes.
export function writeRules(read, singles, context) {
  const isDouble = read.parts.some(({ program }) => program !== read.code);
  const rules = [];
  const own = [];
  for (const part of read.parts) {
    const single = singles.get(part.program);
    if (part.program !== read.code && single) {
      rules.push(...compareSides(read, part, single, context.flag));
      const known = new Set(single.asListed.map(keyOf));
      own.push(...part.lines.filter((line) => !isList(line) && !known.has(keyOf(line))));
    } else if (isDouble && part.program === read.code)
      own.push(...part.lines.filter((line) => !isList(line)));
    own.push(...part.outside);
  }
  return [...rules, ...own.flatMap((line) => writeOwnNote(read, line, isDouble, context))];
}

const writeHeading = ({ code, title, units }) => `[${code}] ${title}|${units}`;

export function writeDegree(read, context) {
  const majors = writeChoices(read, false, context);
  const minors = writeChoices(read, true, context);
  return {
    degrees: [writeHeading(read), ...majors, ""],
    minors: minors.length ? [writeHeading(read), ...minors, ""] : [],
  };
}

// What each program asks for, by program code, both as the page lists it (`asListed`) and as a
// person read it (`lines`). Most come from the page of the single degree. A
// program that is only taught in a double degree comes from the first page that has it.
export function collectPrograms(pages, context) {
  const singles = new Map();
  const add = (code, owner, part, names, asListed = part.lines) =>
    singles.set(code, { code, owner, ...names, units: part.units, lines: part.lines, asListed });
  const namesOf = ({ title, award }) => ({ title, name: award || title });
  for (const read of pages) {
    const isDouble = read.parts.some(({ program }) => program !== read.code);
    if (isDouble) continue;
    const asListed = read.parts[0].lines;
    add(read.code, read, settle(read, context).parts[0], namesOf(read), asListed);
  }
  for (const read of pages)
    for (const part of read.parts) {
      const { program, lines, choices } = part;
      if (singles.has(program) || !(lines.some(isList) || choices.length)) continue;
      add(program, read, part, namesOf(program === read.code ? read : { title: part.title }));
    }
  return singles;
}
