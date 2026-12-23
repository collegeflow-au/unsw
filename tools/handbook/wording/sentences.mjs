// Splits enrolment wording into sentences and says what each one is for: something needed before,
// something allowed in the same term, someone who can't enrol, or advice.

const LABELS = [
  [
    "either",
    /(?:pre-? ?requisites?|prereqs?) ?(?:and\/or|or|and|\/) ?(?:co-? ?requisites?|coreqs?)|(?:co-? ?requisites?|coreqs?) ?(?:and\/or|or|and|\/) ?(?:pre-? ?requisites?|prereqs?)/,
  ],
  [
    "before",
    /pre-? ?requ?i?si?tes?(?:\/s)?|prequisites?|prereqs?|pre-? ?req|pre(?=:)|enrolment requirements?/,
  ],
  ["same", /co-? ?requi?sites?|corerequisites?|coreqs?|co-? ?req/],
  [
    "excluded",
    /exclusions?|excl(?=:)|excluded(?: courses?)?|excludes|equivalent(?: courses?)?|equivalents/,
  ],
  [
    "advice",
    /(?:as|pre)sumed knowledge|recommended(?: knowledge| courses?| preparation)?|note|please note|notes/,
  ],
];
const LABEL = new RegExp(
  `(?:^|(?<=[\\s.;,)/]))(?:${LABELS.map(([, pattern]) => `(${pattern.source})`).join("|")}) ?(?::|(?<=requisites?) - |(?<=requisites?) (?=[A-Z]{4}\\d{4}|\\d+ UOC))\\s*`,
  "gi",
);

const ABBREVIATIONS = "i\\.e|e\\.g|eg|ie|incl|inc|Dr|St|\\bB|No|approx|min|max|Hons|equiv|etc";
const SENTENCE_END = new RegExp(
  `(?<!\\b(?:${ABBREVIATIONS}))\\.\\s+(?=[A-Z(\\["'•\\d])|\\s*//\\s*`,
  "g",
);

// Gives [{ label, text }], in order. Wording without a label is about what is needed before.
function splitByLabel(text) {
  const parts = [];
  let label = "before";
  let isPlural = false;
  let from = 0;
  for (const match of text.matchAll(LABEL)) {
    parts.push({ label, isPlural, text: text.slice(from, match.index).replace(/\band\s*$/i, "") });
    label = LABELS[match.slice(1).findIndex((group) => group !== undefined)][0];
    isPlural = /requisites\b/i.test(match[0]);
    from = match.index + match[0].length;
  }
  parts.push({ label, isPlural, text: text.slice(from) });
  return parts
    .map((part) => ({ ...part, text: part.text.replace(/^[\s.,;:/-]+|[\s.,;:/-]+$/g, "") }))
    .filter((part) => part.text);
}

const isOpenEnded = (line) =>
  /(?:\b(?:and|or|of|plus|either|both|in|from|the|with)|[,(:&/[])$/i.test(line) ||
  (line.match(/[([]/g) ?? []).length > (line.match(/[)\]]/g) ?? []).length;
const carriesOn = (line) => /^(?:and\b|or\b|plus\b|with\b|[,)&/\]]|• ?(?:and|or)\b)/i.test(line);

// A new line on the page starts a new sentence, unless the wording plainly runs on.
const joinLines = (lines) =>
  lines.reduce((joined, line) => {
    const last = joined.at(-1);
    if (last !== undefined && (isOpenEnded(last) || carriesOn(line)))
      joined[joined.length - 1] = `${last} ${line}`;
    else joined.push(line);
    return joined;
  }, []);

const NOT_ALLOWED =
  /\b(?:not (?:be )?(?:permitted|allowed|available|open|eligible|enrolled|enrol|able)|must not|may not|cannot|can not|can't|excluded|excludes|excluding students|exclusion|not enrolled|no longer)\b/i;
const ADVICE =
  /\b(?:recommend\w*|advised?|advisable|encouraged|suggested|preferabl[ey]|desirable|useful|helpful|(?:as|pre)sumed knowledge|assumes knowledge|familiarity|waiver|contact|e-?mail|please|student's responsibility|webforms?|website|https?:|www\.|more information|further information|for details|refer to|visit|should enrol|ideally|expected to have (?:a|some) (?:knowledge|understanding))\b/i;

// "Must complete MATH3599 as a co-requisite or pre-requisite"
const EITHER_AT_THE_END =
  /^(?:students )?(?:must complete )?(?<words>.+?),? as (?:an? )?(?:co-? ?requisites? (?:or|and\/or) (?:an? )?pre-? ?requisites?|pre-? ?requisites? (?:or|and\/or) (?:an? )?co-? ?requisites?)$/i;
const STARTS_WITH_OR = /^or\b[\s,:]*/i;

// `isPlural` after "Prerequisites:", rather than "Prerequisite:". `isOr` when a sentence is another way to meet the one before it: "12 UOC of French. Or approval."
export function readSentences(lines) {
  const found = [];
  for (const { label, isPlural, text } of joinLines(lines).flatMap(splitByLabel))
    for (const sentence of text
      .split(SENTENCE_END)
      .map((part) => part?.trim())
      .filter(Boolean)) {
      const plain = sentence.replace(/[.;,]+$/, "").replace(STARTS_WITH_OR, "");
      const isOr = STARTS_WITH_OR.test(sentence);
      const words = plain.match(EITHER_AT_THE_END)?.groups.words ?? plain;
      const isAdvice = label === "advice" || ADVICE.test(words);
      const isExclusion = label === "excluded" || NOT_ALLOWED.test(words);
      const needed = words === plain ? label : "either";
      const kind = isAdvice ? "advice" : isExclusion ? "excluded" : needed;
      found.push({ kind, label, isPlural, words, isOr });
    }
  return found;
}
