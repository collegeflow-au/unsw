// "Any Level 3 Economics course": rules that name a kind of course instead of listing codes.
import { byOrder, toText } from "./pages.mjs";

// Rules that fit up to this many courses become a list. Wider ones stay in words.
const MOST_CODES_LISTED = 40;
const CODE_TESTS = {
  STARTSWITH: (code, value) => code.startsWith(value),
  // "code = COMP4" is how the Handbook stores "any Level 4 Computer Science course".
  "=": (code, value) => code.startsWith(value),
  "!=": (code, value) => !code.startsWith(value),
};

const ONE_SUBJECT = /^any (?:level (?<level>\d) )?(?<subject>.+) course$/i;
// Subjects that rules name but none spells out as a code.
const OTHER_SUBJECTS = [
  ["finance", "FINS"],
  ["risk management", "RISK"],
  ["information systems", "INFS"],
  ["electrical engineering", "ELEC"],
  ["telecommunications", "TELE"],
];

const readConditions = (rule) =>
  (JSON.parse(rule.rule || "{}").operator_group_members ?? [])
    .map((member) => member.map)
    .filter((map) => map.field !== "subclass");

// The four letters each subject's codes start with, from the rules that say both.
export function collectSubjects(pages) {
  const subjects = new Map(OTHER_SUBJECTS);
  const visit = (container) => {
    for (const rule of container.dynamic_relationship ?? []) {
      const { subject } = toText(rule.description).match(ONE_SUBJECT)?.groups ?? {};
      const [condition, ...others] = readConditions(rule);
      if (subject && !others.length && condition?.field === "code")
        subjects.set(subject.toLowerCase(), condition.input_value.slice(0, 4));
    }
    (container.container ?? []).forEach(visit);
  };
  pages.forEach((page) => (page.curriculumStructure?.container ?? []).forEach(visit));
  return subjects;
}

// Gives { words, codes }. `codes` is null for rules that are not about the code itself, such as
// "any course offered by the Business School".
function readWideRule(rule, { offered }) {
  const conditions = readConditions(rule);
  const isAboutCodes =
    conditions.length > 0 &&
    conditions.every(
      ({ field, operator_value: operator }) => field === "code" && CODE_TESTS[operator],
    );
  if (!isAboutCodes) return { words: toText(rule.description), codes: null };
  const test = (code) =>
    conditions.map(({ operator_value: operator, input_value: value }) => ({
      isWanted: operator !== "!=",
      passes: CODE_TESTS[operator](code, value),
    }));
  const fitting = offered.filter((code) => test(code).every(({ passes }) => passes));
  // "Level 2/3 Chemistry" is stored as "starts with CHEM2 and with CHEM3", which has to mean either.
  const fitsEither = (code) =>
    test(code).every(({ isWanted, passes }) => isWanted || passes) &&
    test(code).some(({ isWanted, passes }) => isWanted && passes);
  const codes = fitting.length ? fitting : offered.filter(fitsEither);
  return { words: toText(rule.description), codes };
}

// Some parts give a rule only as a sentence, in the place of a course.
function readRuleInWords(item, { offered, subjects }) {
  const words = toText(item.description);
  const { level = "", subject = "" } = words.match(ONE_SUBJECT)?.groups ?? {};
  const letters = subjects.get(subject.toLowerCase());
  return {
    words,
    codes: letters ? offered.filter((code) => code.startsWith(letters + level)) : null,
  };
}

// The rules of one part. Gives either their codes or their words, and leaves the other empty.
export function readWideRules(container, context) {
  const read = [
    ...[...(container.dynamic_relationship ?? [])]
      .sort(byOrder)
      .map((rule) => readWideRule(rule, context)),
    ...(container.relationship ?? [])
      .filter((item) => !item.academic_item_code && toText(item.description))
      .map((item) => readRuleInWords(item, context)),
  ];
  const codes = [...new Set(read.flatMap((rule) => rule.codes ?? []))];
  const isShort =
    codes.length > 0 && read.every((rule) => rule.codes) && codes.length <= MOST_CODES_LISTED;
  return isShort
    ? { codes, words: "" }
    : { codes: [], words: [...new Set(read.map((rule) => rule.words))].join(", ") };
}
