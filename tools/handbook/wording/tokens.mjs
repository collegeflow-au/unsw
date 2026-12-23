// Breaks one tidied sentence into tokens: courses, units, marks, other conditions, brackets and the
// words that join them. A token that isn't understood is kept in the Handbook's own words.

const CODE = "[A-Z]{4}\\d{4}";
const GRADES = {
  CR: 65,
  C: 65,
  CREDIT: 65,
  DN: 75,
  D: 75,
  DISTINCTION: 75,
  HD: 85,
  "HIGH DISTINCTION": 85,
  PS: 50,
  PASS: 50,
  P: 50,
};
const GRADE = "high distinction|distinction|credit|pass|HD|DN|CR|PS";
const LEAST =
  "(?:(?:a |an )?(?:at least|minimum(?: of)?|min\\.?|no less than|greater than|above|over) )?(?:an? )?";
const MORE = "(?: ?\\+|(?:,? (?:or|and) (?:above|higher|better|greater|more|over))|(?: minimum))?";

const markOf = (word) => GRADES[word.trim().toUpperCase()] ?? Number(word);

const MARK_BEFORE = `(?:(?:with |achieved |obtained |having )?${LEAST}(?:(?:final |overall |average |course )?(?:mark|grade|result|score) (?:of )?${LEAST})?(?<mark>\\d\\d|${GRADE})%?(?: \\((?:≥|at least )?\\d\\d%?\\))?${MORE}(?: (?:mark|grade|average|result))?(?: or (?:above|higher|better|greater))?,? (?:in|for) (?:either |both |each of |one of |any of )?)`;
const MARK_AFTER = `(?:,? ?(?:\\((?:with )?${LEAST}(?:(?:mark|grade) (?:of )?${LEAST})?(?<inBrackets>\\d\\d|${GRADE}|C|D|P)%?${MORE}(?: (?:mark|grade|average))?(?: or (?:above|higher|better|greater))?\\)|(?:with|at|passed with) ${LEAST}(?:(?:final |overall |course )?(?:mark|grade|result) (?:of )?${LEAST})?(?<after>\\d\\d|${GRADE})%?${MORE}(?: (?:mark|grade|average))?))`;
const EACH_MARK = new RegExp(
  `^,? ?(?:(?:all |each |both )(?:of which )?(?:with|at|having)|with (?:all|each) (?:at|having)|(?:with|at) ${LEAST}(?:mark|grade)) ?${LEAST}(?:(?:mark|grade)s? (?:of )?${LEAST})?(?<mark>\\d\\d|${GRADE})?%?${MORE}(?: in (?:each|either|any|one|both)(?: of (?:these|the above|them))?(?: courses?)?)?`,
  "i",
);

const COURSE = new RegExp(`^(?<code>${CODE})(?!\\d)`);
const AFTER_COURSE = new RegExp(`^${MARK_AFTER}(?! ?\\+? ?(?:WAM|UOC))`, "i");
const BEFORE_COURSE = new RegExp(`^${MARK_BEFORE}(?=[(\\[]?${CODE})`, "i");

const DONE =
  "(?:(?:minimum )?(?:students? )?(?:must |should |need to |will need to )?(?:have |having |be )?(?:successful(?:ly)? )?(?:complet\\w+|passed|obtained|taken|undertaken|attained|gained)(?: of)? )?";
const UNITS = new RegExp(`^${DONE}${LEAST}(?<units>\\d+)\\+? UOC\\b(?<rest>${MORE})`, "i");
const WAM = new RegExp(
  `^(?:(?:and |have |has |with |hold |achieved |obtained |maintain(?:ed)? |a |an )*)(?:${LEAST}(?<first>\\d\\d(?:\\.\\d+)?) ?(?:\\+|%)?(?: minimum)? ?(?:WAM|weighted average mark)|${LEAST}(?:(?:current |overall |minimum |cumulative )*(?:WAM|weighted average mark)(?: \\(WAM\\))?)(?: (?:of|is|equal(?: to)? or (?:above|greater than)|greater than|above|over|=|>=?|≥))* ?${LEAST}(?<second>\\d\\d(?:\\.\\d+)?))${MORE}(?: WAM)?(?: is required)?`,
  "i",
);

const JOINS = [
  [/^(?:,\s*)?and\/or\b/i, "or"],
  [/^(?:,\s*)?(?:and also|and|plus|as well as|together with|followed by)\b/i, "and"],
  [/^(?:,\s*)?[&+]/, "and"],
  [/^(?:,\s*)?or\b/i, "or"],
  [/^\//, "or"],
  [/^;/, ";"],
  [/^,/, ","],
];
const QUANTIFIERS = [
  [
    /^(?:at least )?(?:any )?(?:one|1)(?: course)? (?:of|from)(?: (?:either|the following|these|among))*(?: (?![A-Z]{4}\d)\w+)?(?: courses?)?(?: listed)? ?[:,-]?/i,
    "any",
  ],
  [/^any (?:of )?(?:the following|these)(?: courses?)? ?[:,-]?/i, "any"],
  [/^either(?: of)? ?:?/i, "either"],
  [/^both(?: of)? ?:?/i, "both"],
  [/^all(?: of)?(?: the following| these)?(?: courses?)? ?[:,-]?/i, "all"],
];
const FILLER =
  /^(?:(?:undergraduate |all )?students? (?:must|need to|should|are required to|will|who|have) (?:have |be |also )*|also,? |must (?:also )?(?:have |be )?|(?:have |having )?(?:successful(?:ly)? )?(?:complet(?:ed|ion|ing)|pass(?:ed|ing)?|taken|undertaken)(?: of)?(?=[\s:]*(?:the |both |either |all |any |at least |one |courses? |[A-Z]{4}\d{4}|[([]))|the following(?: courses?)?|(?:the )?courses?(?= [A-Z]{4}\d{4})|have (?=[A-Z]{4}\d{4})|:|•|-(?= ))\s*/i;

// "24 UOC, including PPEC1001". Followed by anything else it is part of what the units must be in.
const INCLUDING = new RegExp(
  `,? ?\\b(?:including|which must include|must include|that includes?|to include)(?: (?:completion of|successful completion of|the following|courses?|:))* ?:?(?= ?[(\\[]*(?:${CODE}|(?:at least )?\\d+ UOC|(?:either|both|(?:at least )?(?:one|any)(?: course)? of|enrol\\w+ in)\\b))`,
  "i",
);

const BRACKETS = { "(": "(", "[": "(", "{": "(", ")": ")", "]": ")", "}": ")" };

// Where a phrase stops: at a bracket, or at a joining word with something readable after it.
const READABLE_START = new RegExp(
  `^(?:[([]*\\s*)?(?:${CODE}|\\d+ UOC|(?:at least|minimum|min|a|an|successful|be|have|must|with|either|both|one of|any of|not|good|permission|approval|consent|complet\\w*|enrol\\w*|admission|admitted|WAM|in (?:program|plan|stream|final|good)|by application|\\d\\d ?\\+? ?WAM|currently|student|equivalent|\\d(?:st|nd|rd|th)[- ]year core)\\b)`,
  "i",
);

// "72 UOC in the Animation major or a Media Arts program": the units can be in either.
const ANOTHER_AREA = /^,? or an? [A-Z][^,;]* (?:major|minor|program|specialisation)s?\b/;

function readPhrase(text, from = 1) {
  let depth = 0;
  for (let at = 0; at < text.length; at++) {
    const character = text[at];
    if ("([{".includes(character)) depth++;
    if (")]}".includes(character) && depth-- === 0) return text.slice(0, at);
    if (depth) continue;
    const rest = text.slice(at);
    if (at >= from && character === ";") return text.slice(0, at);
    const join = rest.match(
      /^,? (?:and|or|plus|as well as|[&+])(?= ?[([]|\b| ) ?(?=\S)|^,? ?(?=\S)|^ ?\/ ?(?=\S)/i,
    );
    if (
      at >= from &&
      join?.[0] &&
      /[,/&+a-z]/i.test(join[0]) &&
      READABLE_START.test(rest.slice(join[0].length))
    )
      return text.slice(0, at);
  }
  return text;
}

function readCourse(text) {
  const before = text.match(BEFORE_COURSE);
  const rest = before ? text.slice(before[0].length) : text;
  if (before && /^[([]/.test(rest)) return null;
  const course = rest.match(COURSE);
  if (!course) return null;
  const after = rest.slice(course[0].length).match(AFTER_COURSE);
  const word = before?.groups.mark ?? after?.groups.inBrackets ?? after?.groups.after;
  return {
    length: (before?.[0].length ?? 0) + course[0].length + (after?.[0].length ?? 0),
    token: {
      type: "course",
      code: course.groups.code,
      mark: word && markOf(word),
      isMarkBefore: Boolean(before),
    },
  };
}

// "6 UOC at Level 1 and 6 UOC at Level 2 in History" is one condition: both are in History.
const TWO_LEVELS = new RegExp(
  `^${DONE}(?<units>\\d+) UOC(?= (?<first>(?:at|from|of|in) level \\d(?: courses)?,? and \\d+ UOC (?:at|from|of|in) level \\d))`,
  "i",
);

function readUnits(text) {
  const levels = text.match(TWO_LEVELS);
  if (levels) {
    const start = levels[0].length + 1 + levels.groups.first.length;
    const rest = readPhrase(text.slice(start), 0);
    const of = levels.groups.first + rest;
    return {
      length: start + rest.length,
      token: { type: "units", units: Number(levels.groups.units), of: of.trim() },
    };
  }
  const match = text.match(UNITS);
  if (!match) return null;
  // What the units must be in: "of Level 2 MATH courses", up to the next condition.
  const all = text.slice(match[0].length);
  const first = readPhrase(all, 0);
  const isInArea = /^ ?(?:in|of|from|at) /i.test(first);
  const another = isInArea ? (all.slice(first.length).match(ANOTHER_AREA)?.[0] ?? "") : "";
  const rest = first + another;
  const including = rest.search(INCLUDING);
  const of = including < 0 ? rest : rest.slice(0, including);
  return {
    length: match[0].length + of.length,
    token: { type: "units", units: Number(match.groups.units), of: of.trim() },
  };
}

function readOne(text) {
  if (BRACKETS[text[0]]) return { length: 1, token: { type: BRACKETS[text[0]] } };
  for (const [pattern, type] of JOINS) {
    const match = text.match(pattern);
    if (match)
      return { length: match[0].length, token: { type, hasComma: match[0].startsWith(",") } };
  }
  const wam = text.match(WAM);
  if (wam)
    return {
      length: wam[0].length,
      token: { type: "wam", wam: Number(wam.groups.first ?? wam.groups.second) },
    };
  const each = text.match(EACH_MARK);
  if (
    each?.groups.mark &&
    !new RegExp(`^ in (?:either )?[([]?${CODE}`).test(text.slice(each[0].length))
  )
    return { length: each[0].length, token: { type: "each", mark: markOf(each.groups.mark) } };
  const known = readCourse(text) ?? readUnits(text);
  if (known) return known;
  const including = text.match(INCLUDING);
  if (including?.index === 0)
    return { length: including[0].length, token: { type: "and", isIncluding: true } };
  for (const [pattern, amount] of QUANTIFIERS) {
    const match = text.match(pattern);
    if (match && /^\s*[([]?\s*(?:[A-Z]{4}\d{4}|a |an |at )/i.test(text.slice(match[0].length)))
      return { length: match[0].length, token: { type: "quantifier", amount } };
  }
  const filler = text.match(FILLER);
  if (filler?.[0]) return { length: filler[0].length };
  const phrase = readPhrase(text);
  return { length: Math.max(1, phrase.length), token: { type: "words", words: phrase.trim() } };
}

// Many conditions give a course's name after its code. `titles` holds the names, to skip them.
function skipTitle(rest, title) {
  if (!title) return rest;
  const plain = (text) =>
    text
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z\d]+/g, " ");
  const start = rest.match(/^[\s:(-]*/)[0];
  const after = rest.slice(start.length);
  for (
    let length = Math.min(after.length, title.length + 6);
    length >= title.length - 4 && length > 3;
    length--
  )
    if (plain(after.slice(0, length)).trim() === plain(title).trim())
      return after.slice(length).replace(start.includes("(") ? /^\s*\)/ : /^$/, "");
  return rest;
}

// "Business Associations (LAWS1091)" is that course, when it is the course's own name.
const dropTitles = (sentence, titles) =>
  sentence.replace(new RegExp(`([A-Z][^()]*) \\((${CODE})\\)`, "g"), (match, words, code) => {
    const plain = (text) => text.toLowerCase().replace(/&/g, "and");
    const title = plain(titles[code] ?? "").trim();
    if (!title || !plain(words).endsWith(title)) return match;
    // Counted from the end, because "&" in one of them changes the length.
    let start = words.length;
    while (start > 0 && plain(words.slice(start)) !== title) start--;
    return plain(words.slice(start)) === title ? words.slice(0, start) + code : match;
  });

export function readTokens(sentence, titles = {}) {
  const tokens = [];
  let rest = dropTitles(sentence, titles);
  while ((rest = rest.trimStart())) {
    const { length, token } = readOne(rest);
    if (token) tokens.push(token);
    rest = rest.slice(length);
    if (token?.type === "course") rest = skipTitle(rest, titles[token.code]);
  }
  return tokens;
}
