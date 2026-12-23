// Reads the files in src/degrees/ while the page is being built: the degrees, what each one asks
// for, the majors, and UNSW's rules for combining them. README.md describes how they are written.

const linesOf = (text) => text.split("\n").filter((line) => line.trim());
const codesOf = (words) => words.split(" ").filter(Boolean);

// A file of sections, each starting "[CODE] Title|more|more", then one line for each thing it holds.
function readSections(text) {
  const sections = [];
  for (const line of linesOf(text)) {
    const [, code, heading] = line.match(/^\[(\w+)\] (.+)$/) ?? [];
    if (code) sections.push({ code, heading: heading.split("|"), rows: [] });
    else if (sections.length) sections.at(-1).rows.push(line.split("|"));
    else throw new Error(`A line comes before the first [CODE]: ${line}`);
  }
  return sections;
}

const GROUP_KIND = /^(honours-)?(core|pick|elective|list)$/;

// What a degree or a major asks for: "kind|units|name|codes" lines, some with "|words" for the finer
// print, and "note|words" lines. "least|6|codes|words" and "most|6|codes|words" say how much of the
// group above them comes from these courses. A kind that starts "honours-" is part of an honours year.
function readRequirements(rows) {
  const groups = [];
  const notes = [];
  for (const [start, ...rest] of rows) {
    const [, honours, kind] = start.match(GROUP_KIND) ?? [];
    if (start === "note") notes.push(rest[0]);
    else if (start === "least" || start === "most") {
      const [units, codes, words] = rest;
      if (!groups.length || !words)
        throw new Error(`Can't read the line ${start}|${rest.join("|")}`);
      (groups.at(-1)[`${start}Of`] ??= []).push({ units, codes: codesOf(codes), words });
    } else if (kind && (rest.length === 3 || rest.length === 4)) {
      const [units, name, codes, words = ""] = rest;
      groups.push({ kind, isHonours: Boolean(honours), units, name, codes: codesOf(codes), words });
    } else throw new Error(`Can't read the line ${[start, ...rest].join("|")}`);
  }
  return { groups, notes };
}

// Majors of the Advanced Science degree have its name after theirs.
const shorten = (title) => title.replace(/ \(Advanced Science\)$/, "");

const readPrograms = (text) =>
  Object.fromEntries(
    readSections(text).map(({ code, heading: [title, name, units, otherNames = ""], rows }) => [
      code,
      { title, name, units, otherNames, ...readRequirements(rows) },
    ]),
  );

const readMajors = (text, shortNames = {}) =>
  Object.fromEntries(
    readSections(text).map(({ code, heading: [title, name, units], rows }) => [
      code,
      {
        title: shorten(title),
        name: shortNames[code] ?? shorten(name),
        units,
        ...readRequirements(rows),
      },
    ]),
  );

const CHOICE_ENDINGS = [
  ["with ", "sharesLimitWith"], // the lists that the limit is shared with, such as "A + B"
  ["or a second from ", "orSecondFrom"], // one of these is needed, or a second one from that list
  ["instead of a second from ", "insteadOf"], // these, or a second one from that list, but not both
  ["ask ", "caution"], // a warning to show with the list
];

// "A + B" is two lists, since names can have commas and "&", as in "Arts, Design & Architecture".
const splitNames = (words) => words.split(" + ");

// "3543|Economics majors|0-2|ECONT1 ECONU1" is a choice of up to two majors. A program on its own
// has none to choose. What can follow is in CHOICE_ENDINGS.
function readChoice([program, name, range = "", majors = "", ...endings]) {
  if (!majors) return { program };
  const [least, most] = range.split("-").map(Number);
  const choice = { program, name, least, most, majors: codesOf(majors) };
  for (const ending of endings) {
    const [start, field] = CHOICE_ENDINGS.find(([words]) => ending.startsWith(words)) ?? [];
    if (!start) throw new Error(`Can't read the end of a list of majors: ${ending}`);
    const words = ending.slice(start.length);
    choice[field] = field === "sharesLimitWith" ? splitNames(words) : words;
  }
  return choice;
}

const readDegrees = (text) =>
  Object.fromEntries(
    readSections(text).map(({ code, heading: [title, units], rows }) => {
      const parts = rows.map(readChoice);
      return [
        code,
        {
          title,
          units: Number(units),
          programs: [...new Set(parts.map(({ program }) => program))],
          choices: parts.filter(({ majors }) => majors),
        },
      ];
    }),
  );

// When a rule applies: every term has to hold. "ACCTA1/ACCTB1" is any of these, "2:" in front asks
// for two of them, and "degree:3521" is that exact degree rather than any degree that includes it.
const readTerm = (term) => {
  const [, prefix = "", codes] = term.match(/^(?:(\w+):)?(.+)$/);
  const isDegree = prefix === "degree";
  return {
    least: Number(isDegree ? 1 : prefix || 1),
    codes: codes.split("/").map((code) => (isDegree ? `degree:${code}` : code)),
  };
};

// What comes between "kind|when|" and the words, for each kind of rule.
const RULE_FIELDS = {
  drop: ["sources", "courses"],
  swap: ["sources", "courses", "others"],
  covers: ["sources", "courses", "others"],
  tag: ["courses", "tag"],
  shared: ["courses", "tag"],
  both: ["courses", "tag"],
  note: [],
  overlap: ["most"],
  apart: [],
  separate: ["sources", "from"],
  outside: ["courses"],
  reserve: ["units"],
  credit: ["units"],
  "level-one": ["units"],
  faculty: [],
};

function readRule(line) {
  const [kind, when, ...rest] = line.split("|");
  const fields = RULE_FIELDS[kind];
  if (!fields || rest.length !== fields.length + 1) throw new Error(`Can't read the rule ${line}`);
  const rule = { kind, when: when.split(" ").map(readTerm), words: rest.at(-1) };
  fields.forEach((field, at) => {
    if (field === "tag" || field === "from") rule[field] = rest[at];
    else if (field === "units") rule[field] = Number(rest[at]);
    else if (field === "most") {
      const [, most, level] = rest[at].match(/^(\d+)(?: at Level (\d))?$/);
      Object.assign(rule, { most: Number(most) }, level && { level: Number(level) });
    }
    // "A+B" needs both courses. "A B" is a choice between them.
    else rule[field] = rest[at].split(/[ +]/);
    if (field === "others") rule.needsAllOthers = rest[at].includes("+");
  });
  return rule;
}

// "MATH1131|ECON1202 MATH1141": UNSW gives no credit for MATH1131 together with either of these.
const readExclusions = (text) =>
  Object.fromEntries(
    linesOf(text)
      .map((line) => line.split("|"))
      .map(([code, others]) => [code, codesOf(others)]),
  );

const listMajors = ({ majors }) => majors;

const pick = (record, keys) =>
  Object.fromEntries(keys.filter((key) => key in record).map((key) => [key, record[key]]));

const isDegreeOrProgram = (code) => /^(degree:)?\d+$/.test(code);

// Gives each degree the pairs of its majors and minors that UNSW doesn't allow together, each as
// two lists: none of the first with any of the second. Some hold only in one degree or program.
function addApart(degrees, rules) {
  const pairs = rules.filter(({ kind }) => kind === "apart").map(({ when }) => when);
  for (const [degreeCode, degree] of Object.entries(degrees)) {
    const offered = new Set(degree.choices.flatMap(listMajors));
    const own = new Set([`degree:${degreeCode}`, ...degree.programs]);
    const isAbout = (when) =>
      when.every(({ codes }) => !codes.some(isDegreeOrProgram) || codes.some((c) => own.has(c)));
    const apart = pairs
      .filter(isAbout)
      .map((when) => when.filter(({ codes }) => !codes.some(isDegreeOrProgram)))
      .map((lists) => lists.map(({ codes }) => codes.filter((code) => offered.has(code))))
      .filter((lists) => lists.every((codes) => codes.length));
    if (apart.length) degree.apart = apart;
  }
  return degrees;
}

// The files in src/degrees/, by name. What they don't have about a major or minor comes from
// `handbook`, the text of every majors.txt and minors.txt in src/faculties/.
export function readDegreeFiles(files) {
  const { degrees: degreeText, programs, majors, combinations, exclusions } = files;
  const { handbook = "", shortNames = "" } = files;
  const degrees = readDegrees(degreeText);
  const names = Object.fromEntries(linesOf(shortNames).map((line) => line.split("=")));
  const known = { ...readMajors(handbook, names), ...readMajors(majors) };
  const offered = Object.values(degrees).flatMap(({ choices }) => choices.flatMap(listMajors));
  const rules = linesOf(combinations).map(readRule);
  return {
    exclusions: readExclusions(exclusions),
    degrees: addApart(degrees, rules),
    programs: readPrograms(programs),
    majors: handbook ? pick(known, offered) : known,
    rules,
  };
}

// Codes in the degree files that nothing stands behind: spelling slips, or courses with no line.
export function findUnknownCodes({ degrees, programs, majors, rules, exclusions }, courses) {
  const known = new Set([
    ...Object.keys(courses),
    ...Object.keys(programs),
    ...Object.keys(majors),
    ...Object.keys(degrees).map((code) => `degree:${code}`),
    "*",
  ]);
  const named = [
    ...Object.values(degrees).flatMap((degree) => [
      ...degree.programs,
      ...degree.choices.flatMap((choice) => choice.majors),
    ]),
    ...[...Object.values(programs), ...Object.values(majors)].flatMap(({ groups }) =>
      groups.flatMap(({ codes, leastOf = [], mostOf = [] }) => [
        ...codes,
        ...[...leastOf, ...mostOf].flatMap((limit) => limit.codes),
      ]),
    ),
    ...Object.entries(exclusions).flatMap(([code, others]) => [code, ...others]),
    ...rules.flatMap(({ when, sources = [], courses: codes = [], others = [] }) => [
      ...when.flatMap((term) => term.codes),
      ...sources,
      ...codes,
      ...others,
    ]),
  ];
  return [...new Set(named)].filter((code) => !known.has(code));
}
