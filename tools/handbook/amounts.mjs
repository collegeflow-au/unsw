// How many units a part of a degree or major asks for. The Handbook says it twice, in its number
// boxes and in standard sentences, so each checks the other.
import { toLines, toText } from "./pages.mjs";

// "Students must take at least 18 UOC of the following courses, including two electives"
const AMOUNT = new RegExp(
  [
    "^(?:(?:a )?students?|you)?(?: (?:must|should|(?<optional>may|can)|need to))? ?(?:take|complete|choose|select)",
    "(?<limit> at least| (?:a )?minimum(?: of)?| up to(?: a maximum of)?| (?:a )?maximum(?: of)?)?",
    "(?: either)? ?(?<units>\\d+)(?: ?- ?(?<upTo>\\d+))? ?UOC",
    "(?:(?:,? (?:and )?(?:up )?to(?: a maximum of)?| or(?: a maximum of)?) (?<most>\\d+) ?UOC)?",
    "(?: of (?:prescribed )?(?:electives?|courses))? (?:of|from)(?: any of)? the following(?: list|(?: elective| core| research)? courses?| electives)?",
    "(?: to satisfy the core requirements of this degree)?",
    "(?<more>,? .+?)??[.:;,]*$",
  ].join(""),
  "i",
);

const ALL_OF_THEM =
  /^(?:students|you) must (?:take|complete)(?: all(?: of)?)? the following(?: core)? courses?\s*[.:]?$/i;

function readAmountSentence(sentence) {
  const {
    limit = "",
    units,
    upTo,
    most = upTo,
    more,
    optional,
  } = sentence.match(AMOUNT)?.groups ?? {};
  if (!units) return null;
  const isAtMost = /maximum|up to/i.test(limit);
  const isAtLeast = /least|minimum/i.test(limit);
  return {
    least: isAtMost || (optional && most) ? 0 : Number(units),
    most: most ? Number(most) : isAtLeast ? undefined : Number(units),
    saysMore: /[a-z]/i.test(more ?? ""),
  };
}

const splitSentences = (html) =>
  toLines(html).flatMap((line) => line.split(/(?<=[.:])\s+(?=[A-Z])/));

// An empty number box and a 0 both mean that nobody filled it in.
const readNumber = (value) => Number(value) || undefined;

// An upper number below the lower one is a slip.
function readNumbers(container) {
  const least = readNumber(container.credit_points);
  const most = readNumber(container.credit_points_max);
  return { least, most: most < least ? undefined : most };
}

// Core courses with only an upper number are all needed, unless they are for some students only: "If
// you commence at Introductory Level, you must take". Electives may stay below it.
function readBoxes(container) {
  const { least, most } = readNumbers(container);
  const isCore =
    container.vertical_grouping?.value === "CC" &&
    !/^if you\b/i.test(toText(container.description));
  return { least: least ?? (isCore ? most : most && 0), most: most ?? least };
}

// Gives { least, most, words, isAtLeast, disagrees }. `words` is what the description says beyond
// the amount. `least` is undefined when nothing is said, and `most` when there is no upper limit.
// The sentence is what people read, so it wins over the boxes unless `trustsBoxes`.
export function readAmount(container, trustsBoxes = false) {
  const sentences = splitSentences(container.description);
  const stated = sentences.map(readAmountSentence).find(Boolean);
  const words = sentences
    .filter((sentence) => readAmountSentence(sentence)?.saysMore !== false)
    .filter((sentence) => !ALL_OF_THEM.test(sentence))
    .join(" ");
  const boxes = { ...readBoxes(container), words };
  if (!stated) return boxes;
  const { least, most } = readNumbers(container);
  const disagrees =
    (least !== undefined && least !== stated.least) ||
    (most !== undefined && stated.most !== undefined && most !== stated.most);
  if (disagrees && trustsBoxes) return { ...boxes, disagrees };
  const isAtLeast = stated.most === undefined;
  return { least: stated.least, most: stated.most ?? most, words, isAtLeast, disagrees };
}

// The amount in the words our degree files use.
export function writeAmount({ least = 0, most = Infinity }) {
  if (most === Infinity) return `${least} or more`;
  if (!least) return `up to ${most}`;
  return least === most ? String(least) : `${least} to ${most}`;
}
