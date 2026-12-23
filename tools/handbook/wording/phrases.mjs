// Conditions that aren't courses: how each kind we know is written. Any other wording is kept as it
// is but not trusted, so that a person reads it.

const CODE = /\b[A-Z]{4}\d{4}\b/;

export const capitalise = (words) => words.charAt(0).toUpperCase() + words.slice(1);

const PHRASES = [
  [
    /^(?:be |have |hold |maintain |and |a |in |of )*good (?:academic )?standing$/i,
    () => "Good academic standing",
  ],
  [
    /^(?:this course is |entry is |enrolment is |available |admission )*(?:by )application only$/i,
    () => "By application only",
  ],
  [
    /^(?:be |currently |only |formally )*(?:enrol(?:l?ed|l?ment|ling)|registered) (?:only )?(?:in|into) (?!UNSW\d)(?<rest>.+)$/i,
    ({ rest }) => `Enrolled in ${rest}`,
  ],
  [
    /^(?:be )?in (?:the )?(?<rest>(?:an? )?.*\b(?:programs?|plans?|streams?|majors?|degrees?|specialisations?|honours)\b.*)$/i,
    ({ rest }) => `Enrolled in ${rest}`,
  ],
  [
    /^(?:be )?(?:admission|admitted|acceptance|accepted|entry) (?:to|into) (?<rest>.+)$/i,
    ({ rest }) => `Admitted to ${rest}`,
  ],
  [
    /^(?:with |by |have |has |obtain |the |a )*(?<what>(?:\w+ ){0,3}?(?:permission|approval|consent)) (?<rest>(?:of|from|by|required|to enrol).*)$/i,
    ({ what, rest }) => `${capitalise(what)} ${rest}`,
  ],
  [
    /^(?:with |by |have |the |a )*(?<what>(?:\w+ ){0,5}(?:permission|approval|consent))(?: required)?$/i,
    ({ what }) => capitalise(what),
  ],
  [/^in (?:the |an? )?(?<rest>.+ \(\d{4}\))$/i, ({ rest }) => `Enrolled in ${rest}`],
  [
    /^(?:be |in |an? |the )*(?<rest>(?:[A-Z]{5}[A-Z\d]\b(?:, | or |, or )?)+ (?:major|stream|plan)s?)$/,
    ({ rest }) => `Enrolled in ${rest}`,
  ],
  [/^(?:an? )?equivalent(?: courses?| subjects?)?$/i, () => "An equivalent course"],
  [
    /^(?:an? )?equivalent (?:(?<what>experience|knowledge) ?)?\((?<who>[^()]*approv[^()]*)\)$/i,
    ({ what = "course", who }) => `An equivalent ${what} (${who})`,
  ],
  [
    /^(?:completion of )?(?:the |all )?(?<year>\w+)[- ]year core(?: courses)?$/i,
    ({ year }) => `${capitalise(year)} year core completed`,
  ],
  [
    /^(?:must )?pass (?<what>Preparation for WIL modules)(?: prior to enrolment)?$/i,
    ({ what }) => `${what} passed`,
  ],
  [
    /^placement must be related to the student's (?<what>major(?: or specialisation)?),? and approved by (?<who>.+?)(?: prior to enrolment)?$/i,
    ({ what, who }) => `A placement related to your ${what}, approved by ${who}`,
  ],
  // "Enrolment in program 3181, or a Vision Science major"
  [
    /^(?<what>an? [A-Z].* (?:major|minor|program|stream|specialisation)(?:\/(?:major|minor))?(?: \d{4}(?:(?:,| or|, or) \d{4})*)?)$/,
    ({ what }) => `Enrolled in ${what}`,
  ],
  [
    /^(?:(?:this|the) course is only (?:available|open)|(?:enrolment (?:is )?)?restricted) to students (?<rest>enrolled in [^;]+)$/i,
    ({ rest }) => capitalise(rest),
  ],
  [
    /^UNSW Diplomas only \((?<codes>[\d, ]+)\)$/i,
    ({ codes }) => `Enrolled in a UNSW Diploma (${codes})`,
  ],
  // The literacy and numeracy test for teachers.
  [
    /^(?:be |have )*(?:pass(?:ed)?|complet(?:ed?|ion of)) (?:the )?LANTITE$/i,
    () => "LANTITE passed",
  ],
  [/^(?<code>\d{4}) program$/i, ({ code }) => `Enrolled in program ${code}`],
  [/^all (?<stage>(?:stage|year) \d) courses$/i, ({ stage }) => `All ${stage} courses completed`],
  [
    /^(?:academic )?program must be (?:either )?(?<code>\d{4}.*)$/i,
    ({ code }) => `Enrolled in program ${code}`,
  ],
  [/^completing (?<what>an? .+ (?:major|specialisation))$/i, ({ what }) => `Completing ${what}`],
  [/^(?<what>language (?:level|placement) (?:assessment|test))$/i, ({ what }) => capitalise(what)],
  [
    /^(?:be )?in (?:the |their )?final (?<rest>(?:year|term|semester)\b.*)$/i,
    ({ rest }) => `In your final ${rest}`,
  ],
  [
    /^(?:the |a )?(?<what>(?:UNSW (?:College |Global |Foundation )?)?(?:Diploma|Foundation Studies)(?: (?:of|in) [A-Z].*)?)$/,
    ({ what }) => `${what} completed`,
  ],
];

export function writePhrase(words) {
  const plain = words
    .replace(/"/g, "'")
    .replace(/[\s.,;:]+$/, "")
    .trim();
  for (const [pattern, write] of PHRASES) {
    const match = plain.match(pattern);
    if (match) return { words: write(match.groups ?? {}), isKnown: !CODE.test(plain) };
  }
  return { words: capitalise(plain), isKnown: false };
}

// ---------- "48 UOC of Level 2 Economics courses" ----------

const PLAIN_UNITS =
  /^(?:(?:\(?(?:overall|in total|total|completed|or more|prior|(?:prior to|before|in order to|to) (?:enrol\w*(?: (?:in|into) this course)?|undertak\w+ this course)|needed|at UNSW|in (?:(?:their|your|the|a) )?(?:program|degree))\)?)\s*)*$/i;
const FOR_SOME = /^(?:overall )?if (?:you are |students are )?enrolled in (?<rest>[^,;]+)$/i;

// The words that can stand around the name of a subject or major. Names are taken out first.
const AREA_WORDS =
  /^(?:(?:\d+ UOC|\d{4}|bachelor|diploma|honours|single|double|dual|degrees?|programs?|stage|level|year|first|second|third|[1-6]|I{1,3}|and|or|above|higher|undergraduate|core|arts|science|law|business|engineering|maths?|coded?|courses?|electives?|prescribed|language|one|any|a|an|the|their|following|declared|specialisations?|majors?|minors?|of|in|at|from|completed|overall|[/,:()-])(?:\s+|$|(?=[/,:()-])|(?<=[/(-])))*$/i;

function isKnownArea(words, names) {
  const plain = words.replace(/\b[A-Z]{4}\b\**|\(\d{4}\)|\(Honours\)/g, " ").replace(names, " ");
  return AREA_WORDS.test(plain.replace(/\s+/g, " ").trim());
}

export function writeUnits({ units, of }, names) {
  const what = of.replace(/^[\s,(]+|[\s,;:]+$/g, "");
  if (PLAIN_UNITS.test(what)) return { words: `${units} UOC completed`, isKnown: true };
  // UNSW's name for its Diploma courses.
  if (what === "GLDIP") return { words: `${units} UOC GLDIP completed`, isKnown: true };
  const { rest: some } = what.match(FOR_SOME)?.groups ?? {};
  if (some) return { words: `${units} UOC completed, if enrolled in ${some}`, isKnown: true };
  const rest = what
    .replace(/^(?:completed )?(?=(?:of|from|in|at)\b)/i, "")
    .replace(/ completed$/i, "")
    .replace(/\blevel (?=\d)/g, "Level ")
    .replace(/\bin (?:one of )?(?:the following )(?:declared )?specialisations?[\s,:]+/i, "in ");
  const isKnown = /^(?:of|from|in|at)\b/i.test(rest) && isKnownArea(rest, names);
  return { words: `${units} UOC ${rest} completed`, isKnown };
}
