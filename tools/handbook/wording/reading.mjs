// Reads a course's enrolment wording into our notation (README.md describes it) and says how far to
// trust the result:
//   sure    every word was understood and the joins are plain
//   rule    a rule settled something the wording leaves open. `why` names the rule
//   unread  something wasn't understood. A person reads it (see readings.mjs)
import { MAYBE_ANY, isGroup, join, readTree } from "./joins.mjs";
import { normalise } from "./normalise.mjs";
import { capitalise, writePhrase, writeUnits } from "./phrases.mjs";
import { readSentences } from "./sentences.mjs";
import { readTokens } from "./tokens.mjs";

// ---------- The tree in our notation ----------

const GRADES = { 65: ":CR", 75: ":DN" };

function writeCourse({ code, mark }) {
  if (!mark || mark <= 50) return code;
  return GRADES[mark] ? code + GRADES[mark] : `(${code}&"A mark of ${mark} or more in ${code}")`;
}

// "A, B or C, each with a mark of 70": the page has no sign for 70, so it is said once in words.
function writeSharedMark(parts) {
  const [{ mark }] = parts;
  const isShared =
    mark > 50 &&
    !GRADES[mark] &&
    parts.every((part) => part.type === "course" && part.mark === mark);
  return (
    isShared &&
    `((${parts.map(({ code }) => code).join("|")})&"A mark of ${mark} or more in that course")`
  );
}

// `context` has the `names` of what UNSW teaches, and collects what is `unknown`.
function writeNode(node, context) {
  if (node.any)
    return (
      writeSharedMark(node.any) || `(${node.any.map((part) => writeNode(part, context)).join("|")})`
    );
  if (node.all) return node.all.map((part) => writeNode(part, context)).join("&");
  if (node.type === "course") return writeCourse(node);
  if (node.type === "wam") return `"WAM of ${node.wam} or more"`;
  const { words, isKnown } =
    node.type === "units" ? writeUnits(node, context.names) : writePhrase(node.words);
  if (!isKnown) context.unknown.push(words);
  return `"${words.replace(/"/g, "'")}"`;
}

function writeTree(tree, context) {
  if (!tree) return "";
  const notation = writeNode(tree, context);
  return isGroup(tree) ? notation.replace(/^\(([^()]*)\)$/, "$1") : notation;
}

// ---------- Who can't enrol ----------

const CANNOT = [
  [
    /^this course cannot be taken during (?:an|the|their) honours year$/i,
    () => "Students in their Honours year",
  ],
  [
    /^(?:also,? )?(?:students )?(?:must )?not (?:be )?(?:enrolled|enrolment) in (?<rest>.+)$/i,
    ({ rest }) => `Students in ${rest}`,
  ],
  [
    /^(?<who>(?:\w[\w-]* )?students\b.*?),? (?:are|is) (?:not (?:permitted|allowed|eligible|able)|excluded|unable)(?: (?:to|from) .*)?$/i,
    ({ who }) => who,
  ],
  [/^not (?:available|open) (?:to|for) (?<rest>.+)$/i, ({ rest }) => capitalise(rest)],
  [/^enrol(?:ment|led) in (?<rest>[^,;]*\d{4}.*)$/i, ({ rest }) => `Students in ${rest}`],
  [/^(?<rest>all [^,;]+ programs)$/i, ({ rest }) => `Students in ${rest.replace(/^A/, "a")}`],
  [
    /^(?:this course is )not (?:available|open) (?:to|for) (?<rest>.+)$/i,
    ({ rest }) => capitalise(rest),
  ],
];
const ONLY_COURSES = /^(?:[A-Z]{4}\d{4}|\(?or\)?|and|&|[\s,;:/()[\]•-])+$/i;

function readExclusion({ label, words }, titles) {
  const withoutTitles = readTokens(words, titles).every(({ type }) => type !== "words");
  if (label === "excluded" && (ONLY_COURSES.test(words) || withoutTitles)) return { who: "" };
  for (const [pattern, write] of CANNOT) {
    const match = words.match(pattern);
    if (match)
      return { who: write(match.groups), isKnown: !/[A-Z]{4}\d{4}|\bUOC\b|\bWAM\b/.test(words) };
  }
  return { who: capitalise(words), isKnown: false };
}

// ---------- A whole wording ----------

const isWorthReading = (words) => /[A-Z]{4}\d{4}|\bUOC\b|\bWAM\b|\bmust\b|\bonly\b/i.test(words);

// `known` is every course code ever listed, `titles` the names of this year's courses, and `names` a
// pattern for the names of subjects, majors, degrees and schools.
export function readWording(lines, { known, titles, names }) {
  const sentences = readSentences(lines.map((line) => normalise(line, known)));
  const sides = { before: [], same: [] };
  const why = new Set();
  const problems = [];
  const cannot = [];
  const advice = [];
  for (const sentence of sentences) {
    if (sentence.kind === "advice") {
      advice.push(sentence.words);
      if (sentence.label === "advice" && isWorthReading(sentence.words))
        why.add("a note was left out");
      continue;
    }
    if (sentence.kind === "excluded") {
      const { who, isKnown } = readExclusion(sentence, titles);
      if (who) cannot.push(who);
      if (who && !isKnown) problems.push(`who can't enrol: ${who}`);
      continue;
    }
    const { tree, doubts = [], problem } = readTree(readTokens(sentence.words, titles));
    const side = sides[sentence.kind === "before" ? "before" : "same"];
    // "Prerequisites: A, B" asks for both, while "Prerequisite: A, B" may mean either.
    const isUnclear = doubts.includes(MAYBE_ANY) && !sentence.isPlural;
    if (problem || isUnclear) problems.push(`${problem ?? MAYBE_ANY}: ${sentence.words}`);
    else if (sentence.isOr && side.length) {
      side.push(join("any", [side.pop(), tree]));
      why.add("or in a new sentence");
    } else side.push(tree);
    if (sentence.isOr && !side.length)
      problems.push(`or, with nothing before it: ${sentence.words}`);
    doubts.forEach((doubt) => why.add(doubt));
  }
  const unknown = [];
  const [before, same] = [sides.before, sides.same].map((trees) =>
    writeTree(trees.length ? join("all", trees) : null, { names, unknown }),
  );
  problems.push(...unknown.map((words) => `not a known condition: ${words}`));
  const notation =
    before +
    (same && `~${same}`) +
    (cannot.length ? `${before || same ? "&" : ""}!"${cannot.join("; ").replace(/"/g, "'")}"` : "");
  return {
    notation,
    trust: problems.length ? "unread" : why.size ? "rule" : "sure",
    why: problems.length ? problems : [...why],
    advice,
  };
}
