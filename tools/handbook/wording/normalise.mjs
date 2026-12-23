// Tidies the Handbook's enrolment wording before it is read: one way of writing units, course codes
// spelt out in full, and plain quotes and dashes. The wording shown on the page is never changed.

const CODE = "[A-Z]{4}\\d{4}";
const ANY_CASE_CODE = /\b([A-Za-z]{4}) ?(\d{4})(?!\d)/g;
const GLUED_BEFORE = new RegExp(`([a-z,;.)\\]])(${CODE})`, "g");
const GLUED_AFTER = new RegExp(`(${CODE})(?=[A-Za-z(\\[])`, "g");
// "PHYS1121/1131/1141" and "MATH1231, 1241 or 1251"
const SHORT_CODE = new RegExp(
  `(${CODE})(\\s*(?:/|,|,? ?\\bor\\b|,? ?\\band\\b|&)\\s*)(\\d{4})\\b(?! ?UOC)`,
  "g",
);

function spellOutCodes(text, known) {
  let spelled = text;
  let before;
  do {
    before = spelled;
    spelled = spelled.replace(SHORT_CODE, (match, code, join, digits) => {
      const full = code.slice(0, 4) + digits;
      return known.has(full) ? code + join + full : match;
    });
  } while (spelled !== before);
  return spelled;
}

export function normalise(text, known) {
  const tidied = text
    .replace(/[‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[•·]/g, " • ")
    .replace(ANY_CASE_CODE, (match, letters, digits) => {
      const code = letters.toUpperCase() + digits;
      return known.has(code) || !match.includes(" ") ? code : match;
    })
    .replace(/\bLevel (I{1,3})\b/gi, (_, numeral) => `Level ${numeral.length}`)
    .replace(GLUED_BEFORE, "$1 $2")
    .replace(GLUED_AFTER, "$1 ")
    .replace(
      /(\d)\s*(?:units? of credits?|credit points?|units?|credits|UOCs?|U\.O\.C\.?)(?![a-z])/gi,
      "$1 UOC",
    )
    .replace(/\bUOCs?\b/gi, "UOC")
    .replace(/\s+/g, " ")
    .trim();
  return spellOutCodes(tidied, known);
}
