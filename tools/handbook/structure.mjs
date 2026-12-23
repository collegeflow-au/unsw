// Turns what a Handbook page lists for a degree, major or minor into the lines our degree files
// use: "kind|units|name|codes" and "note|words" (README.md describes them). Whatever doesn't add
// up is flagged with a reason, never guessed.
import { readAmount, writeAmount } from "./amounts.mjs";
import {
  NOTHING,
  addNeeds,
  asElective,
  asPickIfOne,
  exactly,
  joinPicks,
  note,
  shareTotal,
  unique,
} from "./entries.mjs";
import { byOrder, toLines, toText } from "./pages.mjs";
import { readWideRules } from "./wide-rules.mjs";

const CHOICES = ["undergrad_major", "undergrad_minor", "honours", "any_spec", "postgrad_spec"];
const NOTES = ["IR", "LR"];
const FILLERS = { FE: "Free electives", GE: "General Education" };
const ANYTHING = { needs: { least: 0, most: Infinity } };
const TAKEN_AGAIN =
  /\btimes\b|\btwice\b|\b(?:in|over) (?:two|three)\b|\beach of\b|\b(?:per|each|every) (?:semester\/)?term\b|multi-?term|consecutive|successive|\bin T1 and\b|for three trimesters/i;

const groupOf = (container) => container.vertical_grouping?.value ?? "";

const COMPONENT = /^Disciplinary Component\b(?:\s*[-–]\s*(?<program>\d{4})\b)?\s*(?<title>.*)$/;

// The Disciplinary Component is the degree itself, so its name says nothing.
const nameOf = (container) =>
  toText(container.title)
    .replace(COMPONENT, "")
    .replace(/\s*:$/, "")
    .replace(/^One? of the following( courses)?$/i, "One of the following");

// `totals` has the units of courses that run over several terms.
const itemsOf = (container, types, totals = {}) =>
  (container.relationship ?? [])
    .filter((item) => item.academic_item_code && types.includes(item.academic_item_type?.value))
    .sort(byOrder)
    .map((item) => ({
      code: item.academic_item_code,
      units: totals[item.academic_item_code] ?? Number(item.academic_item_credit_points || 0),
      type: item.academic_item_type.value,
      connector: item.parent_connector?.value,
    }));

// ---------- The courses listed directly in one part ----------

function readPick(name, items, amount, flag) {
  const sizes = unique(items.map((item) => item.units)).sort((one, other) => one - other);
  if (sizes.length > 1)
    flag(
      "sizes",
      `${name} is a choice between courses of different sizes: ${sizes.join(", ")} UOC`,
    );
  return {
    line: { kind: "pick", units: String(sizes[0]), name, codes: items.map((item) => item.code) },
    needs: { least: sizes[0], most: sizes.at(-1) },
    sizes,
    isOpen: !amount.least,
  };
}

const isOneOf = (container, items) =>
  groupOf(container) === "one_of_the_following" ||
  (items.length > 1 && items.every((item) => item.connector === "OR"));

// "Enrol in either SOMS4888 full-time (16 UOC) for three terms, or SOMS4884 part-time (8 UOC) for six
// terms": one of the two, taken until the total is reached.
const isEitherOr = (words, items) =>
  items.length === 2 &&
  /\beither\b.+\bor\b/i.test(words) &&
  items.every((item) => words.includes(item.code));

// Gives a list of one entry, or of none when no courses are listed.
function readCourses(container, amount, wideCodes, { flag, hasParts, totals }) {
  const name = nameOf(container);
  const items = itemsOf(container, ["subject"], totals);
  const codes = unique([...items.map((item) => item.code), ...wideCodes]);
  if (!codes.length) return [];
  if (isOneOf(container, items)) return [readPick(name, items, amount, flag)];
  if (amount.least && isEitherOr(amount.words, items))
    return [
      {
        line: { kind: "pick", units: String(amount.least), name, codes },
        needs: exactly(amount.least),
      },
    ];

  const total = items.reduce((units, item) => units + item.units, 0);
  const sizes = wideCodes.length ? undefined : unique(items.map((item) => item.units));
  const isCore = ["CC", ""].includes(groupOf(container));
  const hasAmount = amount.least !== undefined && !hasParts;
  const asksForAll = amount.least >= total && !(amount.most > amount.least);
  if (!wideCodes.length && (hasAmount ? asksForAll : isCore)) {
    const units = hasAmount ? amount.least : total;
    if (units > total && !TAKEN_AGAIN.test(amount.words))
      flag("short", `${name} asks for ${units} UOC but lists ${total}`);
    const line = { kind: "core", units: String(units), name, codes };
    return [{ line, needs: exactly(units), isOpen: !hasAmount, sizes }];
  }
  const line = { kind: "elective", name, codes };
  const most = wideCodes.length ? undefined : total;
  const entry = { line, isOpen: !hasAmount, sizes };
  return [asPickIfOne(asElective(entry, hasAmount ? amount : { most }))];
}

// ---------- One part of a page, and everything inside it ----------

function readChoice(container, program) {
  const items = itemsOf(container, ["major", "minor", "honours", "specialisation"]);
  return {
    program,
    name: nameOf(container),
    words: toText(container.description),
    items: items.map(({ code, type }) => ({ code, isMinor: type === "minor" })),
  };
}

// Parts that hold no course lists of their own: notes, free electives, and choices of major.
function readSpecialPart(container, amount, { program }) {
  const group = groupOf(container);
  const name = nameOf(container);
  const needs = { least: amount.least ?? 0, most: amount.most ?? Infinity };
  if (NOTES.includes(group))
    return { entries: [note(name, toText(container.description))], choices: [], needs: NOTHING };
  if (FILLERS[group] && !container.container?.length) {
    const courses = itemsOf(container, ["subject"]).map((item) => item.code);
    const says = [`${writeAmount(amount)} UOC.`, amount.words, courses.join(" ")];
    const entry = { ...note(FILLERS[group], says.filter(Boolean).join(" ")), needs };
    return { entries: [entry], choices: [], needs };
  }
  if (!CHOICES.includes(group) || container.container?.length) return null;
  const choice = readChoice(container, program);
  // Its first sentence only says how many to choose. Anything after that is worth keeping.
  const saysMore = /[.:] \S/.test(choice.words);
  return {
    entries: saysMore ? [note(name, choice.words)] : [],
    choices: [choice],
    needs: ANYTHING.needs,
  };
}

// "Accounting: Core" and "Finance: Core" when one part holds several lists of the same name.
function nameApart(read) {
  const names = read.flatMap(({ entries }) =>
    unique(entries.filter(({ line }) => line.codes).map(({ line }) => line.name)),
  );
  const isShared = (name) =>
    name !== "One of the following" && names.indexOf(name) !== names.lastIndexOf(name);
  return read.map((part) => ({
    ...part,
    entries: part.entries.map((entry) =>
      isShared(entry.line.name) && part.name !== entry.line.name
        ? { ...entry, line: { ...entry.line, name: `${part.name}: ${entry.line.name}` } }
        : entry,
    ),
  }));
}

// Some parts put their list of electives one level down, beside its "one of" lists.
function findMainList(container, inside) {
  const lists = inside.filter(({ line }) => line.codes && line.kind !== "pick");
  const isElective =
    groupOf(container) === "PE" && lists.length === 1 && lists[0].line.kind === "elective";
  return isElective ? lists[0] : undefined;
}

// Gives { name, entries, choices, needs }.
function readPart(container, context) {
  const name = nameOf(container);
  const amount = readAmount(container, context.trustsBoxes);
  const special = readSpecialPart(container, amount, context);
  if (container.exclude === "true") context.flag("excluded", `${name} is marked as excluded`);
  if (special) return { name, ...special };
  if (amount.disagrees) context.flag("amounts", `${name}: the number and the sentence differ`);

  const parts = [...(container.container ?? [])].sort(byOrder);
  const wide = readWideRules(container, context);
  const hasParts = parts.length > 0;
  const [own] = readCourses(container, amount, wide.codes, { ...context, hasParts });
  const read = nameApart(parts.map((part) => readPart(part, context)));
  const inside = read.flatMap((part) => part.entries);
  const main = own ?? findMainList(container, inside);
  let entries = joinPicks(
    main,
    inside.filter((entry) => entry !== main),
    name,
  );
  if (wide.words) {
    const units = amount.least === undefined ? "" : `${writeAmount(amount)} UOC`;
    const heading = [name === wide.words ? "" : name, units].filter(Boolean).join(", ");
    entries.push({ line: note(heading, `${wide.words}.`).line, ...ANYTHING });
  }
  const holdsChoices = read.some((part) => part.choices.length);
  if (hasParts && amount.least !== undefined && !holdsChoices)
    entries = shareTotal(entries, read, amount, name, context.flag);
  if (amount.words) entries.push(note(name, amount.words));
  if (!entries.length && !holdsChoices && amount.least) {
    context.flag(
      "empty",
      `${name || "The page"} asks for ${writeAmount(amount)} UOC but lists nothing`,
    );
    entries.push(note(name, `${writeAmount(amount)} UOC.`));
  }
  return {
    name,
    entries,
    choices: read.flatMap((part) => part.choices),
    needs:
      amount.least === undefined
        ? addNeeds([...(own ? [own] : []), ...read, ...(wide.words ? [ANYTHING] : [])])
        : { least: amount.least, most: amount.isAtLeast ? Infinity : (amount.most ?? Infinity) },
  };
}

// ---------- A whole page ----------

// The additional notes are mostly contacts and honours advice. Only a few sentences are about courses.
const COURSE_RULE =
  /^(?=.*\b[A-Z]{4}\d{4}\b).*\b(?:must|counted as|in place of|treated as|required to take)\b/;

// "Students must have completed 24 UOC before taking any level 2 course", and the like.
const readPageRules = (page) => [
  ...(page.hb_enrolment_rules ?? []).flatMap(({ enrolment_rule: rules = [] }) =>
    [rules].flat().map((rule) => toText(rule.description)),
  ),
  ...toLines(page.additional_notes)
    .flatMap((line) => line.replace(/^• /, "").split(/(?<=\.) /))
    .filter((sentence) => COURSE_RULE.test(sentence)),
];

// Gives a part for each degree on the page. `outside` holds the notes on a degree's page that are
// not about its own courses, such as General Education.
function readParts({ code, units }, page, context) {
  const parts = new Map();
  const partOf = (program, title = "") => {
    if (!parts.has(program))
      parts.set(program, { program, title, units: 0, lines: [], choices: [], outside: [] });
    return parts.get(program);
  };
  const containers = [...(page.curriculumStructure?.container ?? [])].sort(byOrder);
  const components = containers.map(
    (container) => toText(container.title).match(COMPONENT)?.groups,
  );
  let fillers = 0;
  const read = containers.map((container, at) => {
    const program = components[at]?.program ?? code;
    const result = readPart(container, { ...context, program });
    const part = partOf(program, components[at]?.title);
    const isOutside = components.some(Boolean) && !components[at];
    if (FILLERS[groupOf(container)])
      fillers += result.needs.most < Infinity ? result.needs.most : result.needs.least;
    else if (!isOutside || result.entries.some(({ line }) => line.codes))
      part.units += result.needs.least;
    for (const { line, isShared } of result.entries) {
      (isOutside && !line.codes ? part.outside : part.lines).push(line);
      if (line.units === "0 or more" && !isShared)
        context.flag("amounts", `${line.name} doesn't say how many units to take`);
    }
    part.choices.push(...result.choices);
    return result;
  });
  // A page whose own parts give no total, or options that come to more, has all but the fillers.
  for (const part of components.some((each) => each?.program) ? [] : parts.values())
    if (!part.units || part.units > units - fillers) part.units = units - fillers;
  const rules = readPageRules(page).map((words) => note(words).line);
  if (rules.length) partOf(code).outside.push(...rules);
  return { parts, partOf, needs: addNeeds(read), isEmpty: !containers.length };
}

const fits = ({ least, most }, units) => !units || (least <= units && most >= units);

// Where the Handbook's own parts don't add up to its total, the reader is told so.
function addTotalNote({ parts, partOf, needs }, { code, units }, flag) {
  if (fits(needs, units)) return;
  const said = writeAmount(needs);
  const isDouble = parts.size > 1 && needs.least > units;
  const words = isDouble
    ? `Some courses count towards both halves of this degree: the halves add up to ${said} UOC, and the degree is ${units} UOC.`
    : `The Handbook asks for ${units} UOC but lists ${needs.most ? `${said} UOC` : "no courses"}.`;
  if (!isDouble) flag("total", words);
  partOf(code).outside.push(note(words).line);
}

// Reads a degree, major or minor. `offered` is every course code there is a page for, `subjects` the
// letters each subject's codes start with, and `flag(kind, words)` is told about anything that needs a person. Gives a list of parts: a double
// degree has one for each degree in it, and whatever is outside them has its own code. A part has
// `units` for its own courses, without free electives and General Education, and then `lines`, `choices` of majors and minors, and notes from `outside` the degree's own courses.
export function readStructure({ code, units }, page, { offered, subjects, totals }, flag) {
  const read = (trustsBoxes) => {
    const flags = [];
    const context = { offered, subjects, totals, trustsBoxes, flag: (...said) => flags.push(said) };
    return { ...readParts({ code, units }, page, context), flags };
  };
  // Where a sentence and its number box differ, the page's total says which one is right.
  let reading = read(false);
  const disagrees = reading.flags.some(([kind]) => kind === "amounts");
  if (disagrees && !fits(reading.needs, units)) reading = read(true);
  const isSettled =
    disagrees && units && fits(reading.needs, units) && reading.needs.most < Infinity;
  reading.flags
    .filter(([kind]) => !(isSettled && kind === "amounts"))
    .forEach((said) => flag(...said));
  if (reading.isEmpty) flag("empty", "The page lists nothing");
  addTotalNote(reading, { code, units }, flag);

  const lists = [...reading.parts.values()].flatMap(({ lines }) =>
    lines.filter((line) => line.codes),
  );
  const unknown = unique(lists.flatMap((line) => line.codes)).filter(
    (one) => !offered.includes(one),
  );
  if (unknown.length) flag("unknown", `No 2027 page for ${unknown.join(" ")}`);
  return [...reading.parts.values()];
}
