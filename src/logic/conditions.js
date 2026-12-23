// Reads entry conditions while the page is being built. A condition is written like
//   (ECON1101|COMM1100)&ECON1202&"Enrolled in program 3478"~MATH1141
// where & is and, | is or, quotes hold anything that isn't a course, and ~ starts what may be taken
// in the same term. It becomes a tree: see expressions.js for the shape.

const TOKEN = /"[^"]*"|[A-Z]{4}\d{4}(?::\w+)?|[&|()]|\S/g;
const COURSE = /^[A-Z]{4}\d{4}(:\w+)?$/;

// Joins parts with "all" or "any", folding in parts that are already joined the same way.
function join(parts, kind) {
  return parts.length > 1 ? { [kind]: parts.flatMap((part) => part[kind] || [part]) } : parts[0];
}

function parseCondition(text) {
  const tokens = text.match(TOKEN) || [];
  let at = 0;

  function readOne() {
    const token = tokens[at++] || "";
    if (token === "(") {
      const inside = readAny();
      if (tokens[at++] !== ")") throw new Error(`A bracket isn't closed in ${text}`);
      return inside;
    }
    if (token.startsWith('"')) return { condition: token.slice(1, -1) };
    if (COURSE.test(token)) return token;
    throw new Error(`Can't read "${token}" in ${text}`);
  }

  function readJoined(symbol, readPart, kind) {
    const parts = [readPart()];
    while (tokens[at] === symbol) {
      at++;
      parts.push(readPart());
    }
    return join(parts, kind);
  }

  const readAll = () => readJoined("&", readOne, "all");
  const readAny = () => readJoined("|", readAll, "any");

  const condition = readAny();
  if (at < tokens.length)
    throw new Error(`Can't read "${tokens.slice(at).join(" ")}" at the end of ${text}`);
  return condition;
}

// One side of the Handbook's wording in our notation, or null if it holds more than courses.
function toNotation(wording) {
  const notation = wording
    .replace(/([A-Z]\d{4})or/g, "$1 or") // a typing slip in the Handbook: "ECON1101or"
    .replace(/^\s*(Pre-?requisites?|Prereqs):?\s*/i, "")
    .replace(/\//g, " or ")
    .replace(/\band\b/gi, "&")
    .replace(/\bor\b/gi, "|")
    .replace(/,/g, "|")
    .replace(/\|\s*\|/g, "|")
    .trim();
  const hasOtherSymbols = /[^A-Z0-9&|()\s]/.test(notation);
  const hasOtherWords = /[A-Z]{5,}|\b\d+\b/.test(notation);
  return hasOtherSymbols || hasOtherWords ? null : notation;
}

// Turns plain Handbook wording, such as "Prerequisite: ECON1101 or COMM1100", into our notation.
// Gives null when it says anything more, so that a person writes it out in conditions.txt.
export function readHandbookWording(wording) {
  const [before, sameTerm = ""] = wording
    .replace(/\.\s*$/, "")
    .split(/\.?\s*Co-?requisites?:\s*/i)
    .map(toNotation);
  if (before === null || sameTerm === null) return null;
  return before + (sameTerm ? `~${sameTerm}` : "");
}

// Splits a whole line of our notation into its three parts. !"..." says who can't enrol.
export function readCondition(notation) {
  let cannotEnrol = "";
  const rest = notation.replace(/&?!"([^"]*)"/, (_, who) => {
    cannotEnrol = who;
    return "";
  });
  const [before = "", sameTerm = ""] = rest.split("~").map((part) => part.trim());
  return {
    prerequisites: before ? parseCondition(before) : undefined,
    corequisites: sameTerm ? parseCondition(sameTerm) : undefined,
    cannotEnrol: cannotEnrol || undefined,
  };
}
