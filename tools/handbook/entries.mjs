// The lines a degree, major or minor is made of while it is being read, each with how many units it
// asks for, and what happens when several lists share one total.
import { writeAmount } from "./amounts.mjs";

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
export const unique = (list) => [...new Set(list)];

// An entry's `needs` run from `least` to `most`, so that totals can be checked. It `isOpen` when the
// page gives no amount for it. Entries that hold no list ask for nothing.
export const NOTHING = { least: 0, most: 0 };
export const exactly = (units) => ({ least: units, most: units });
export const note = (...words) => ({
  line: { kind: "note", words: words.filter(Boolean).join(": ") },
  needs: NOTHING,
});
export const addNeeds = (list) => ({
  least: sum(list.map(({ needs }) => needs.least)),
  most: sum(list.map(({ needs }) => needs.most)),
});
const isList = ({ line }) => Boolean(line.codes);

export const asElective = (entry, amount) => ({
  ...entry,
  line: { ...entry.line, kind: "elective", units: writeAmount(amount) },
  needs: { least: amount.least ?? 0, most: amount.most ?? Infinity },
});

// "6 UOC from these" is one course when each of them has 6 UOC, or more over several terms.
export function asPickIfOne(entry) {
  const { line, needs, sizes = [] } = entry;
  const isOne =
    line.codes?.length > 1 &&
    needs.least === needs.most &&
    sizes.length > 0 &&
    sizes.includes(needs.most) &&
    sizes.every((size) => size >= needs.most);
  return isOne && needs.most > 0 ? { ...entry, line: { ...line, kind: "pick" } } : entry;
}

// "Choose 18 UOC" from a list and from "one of" these two or three. When only the whole has an
// amount, the two or three are other forms of one course: they join the list, and a note says that
// only one of them counts.
export function joinPicks(own, inside, name) {
  const picks = inside.filter(({ line, isOpen }) => line.kind === "pick" && isOpen);
  if (own?.line.kind !== "elective" || !own.isOpen || !picks.length)
    return [own, ...inside].filter(Boolean);
  const all = [own, ...picks];
  const codes = unique(all.flatMap(({ line }) => line.codes));
  const sizes = unique(all.flatMap((entry) => entry.sizes ?? [NaN]));
  return [
    { ...own, line: { ...own.line, name, codes }, sizes },
    ...inside.filter((entry) => !picks.includes(entry)),
    ...picks.map(({ line }) => note(name, `only one of ${line.codes.join(", ")} counts.`)),
  ];
}

// "6 UOC from either list" when every course in the lists has 6 UOC: that is one course from them.
function readAsOnePick(entries, amount, name) {
  const lists = entries.filter(isList);
  const isOneCourse =
    amount.least === amount.most &&
    lists.every(({ sizes }) => sizes?.every((size) => size === amount.most));
  if (!isOneCourse) return null;
  const codes = unique(lists.flatMap(({ line }) => line.codes));
  return [
    {
      line: { kind: "pick", units: String(amount.most), name, codes },
      needs: exactly(amount.most),
    },
    ...entries.filter((entry) => !isList(entry)),
  ];
}

// "Either a thesis (12 UOC) or a research thesis (12 UOC)": when each part alone meets the total
// and together they go over it, they are options. Gives null when they aren't.
function readAsOptions(parts, amount, name) {
  const withLists = parts.filter(({ entries }) => entries.some(isList));
  const meetsTotal = ({ needs }) =>
    needs.least >= amount.least && needs.least <= amount.most && needs.least > 0;
  if (withLists.length < 2 || !withLists.every(meetsTotal)) return null;
  const orNothing = (units) => (/^(?:0|up to) /.test(units) ? units : `0 or ${units}`);
  const asOption = (part) => (entry) => {
    if (!isList(entry)) return entry;
    const isNamed = entry.line.name.startsWith(part.name) || entry.isOption;
    const line = {
      ...entry.line,
      kind: "elective",
      units: orNothing(entry.line.units),
      name: isNamed ? entry.line.name : `${part.name}: ${entry.line.name}`,
    };
    return { ...entry, line, isOption: true, needs: { least: 0, most: entry.needs.most } };
  };
  const options = withLists.map((part) => part.name).join("; ");
  return [
    ...parts.flatMap((part) => part.entries.map(asOption(part))),
    note(name, `choose one of these options: ${options}.`),
  ];
}

// A list without an amount can't take more than the others leave, and the only such list takes all
// of it.
function fillOpenLists(entries, amount) {
  const isOpenList = (entry) => entry.isOpen && entry.line.kind === "elective";
  const isOnlyOne = entries.filter(isOpenList).length === 1;
  return entries.map((entry) => {
    if (!isOpenList(entry)) return entry;
    const others = addNeeds(entries.filter((other) => other !== entry));
    const left = amount.most === undefined ? Infinity : amount.most - others.least;
    const most = isOnlyOne ? left : Math.min(entry.needs.most, left);
    return asElective(entry, {
      least: isOnlyOne ? Math.max(0, amount.least - others.most) : 0,
      most,
    });
  });
}

const needsTooMuch = (entries, amount) => addNeeds(entries).least > amount.most;

// Makes the lists inside one part agree with its total. `parts` are the parts the entries came
// from. Gives the entries, changed where needed.
export function shareTotal(entries, parts, amount, name, flag) {
  let shared = entries;
  if (needsTooMuch(shared, amount)) {
    const settled = readAsOnePick(shared, amount, name) ?? readAsOptions(parts, amount, name);
    if (settled) return settled;
    // A list without an amount that alone goes over the total can't be compulsory.
    shared = shared.map((entry) =>
      entry.isOpen && entry.needs.most > amount.most
        ? asElective(entry, { most: entry.needs.most })
        : entry,
    );
  }
  if (needsTooMuch(shared, amount)) {
    flag(
      "over",
      `${name} asks for ${writeAmount(amount)} UOC but its lists need ${addNeeds(shared).least}`,
    );
    shared = shared.map((entry) =>
      isList(entry) ? asElective(entry, { most: entry.needs.most }) : entry,
    );
  }
  const filled = fillOpenLists(shared, amount);
  // A list that would be left with nothing means that the others aren't all compulsory either.
  const isCrowded = filled.some(
    (entry) => isList(entry) && entry.needs.most <= 0 && entry.line.units !== "0",
  );
  if (isCrowded)
    flag(
      "over",
      `${name} asks for ${writeAmount(amount)} UOC from more lists than it has room for`,
    );
  shared = isCrowded
    ? shared.map((entry) =>
        isList(entry)
          ? asElective(entry, { most: Math.min(entry.needs.most, amount.most) })
          : entry,
      )
    : filled.map(asPickIfOne);
  const needs = addNeeds(shared);
  if (needs.most < amount.least)
    flag("short", `${name} asks for ${writeAmount(amount)} UOC but its lists hold ${needs.most}`);
  const lists = shared.filter(isList);
  const isExact = needs.least === amount.least && needs.most === amount.most;
  if (isExact) return shared.map((entry) => ({ ...entry, isOpen: false }));
  if (lists.length < 2 || !name) return shared.map((entry) => ({ ...entry, isShared: true }));
  // A total over several lists, such as "18 UOC from lists A, B and C", has no line of its own.
  const names = unique(lists.map(({ line }) => line.name)).filter(
    (each) => each !== "One of the following",
  );
  const from = names.length ? `, from ${names.join("; ")}` : "";
  return [
    ...shared.map((entry) => ({ ...entry, isShared: true })),
    note(name, `${writeAmount(amount)} UOC in all${from}.`),
  ];
}
