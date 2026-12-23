// Finds degrees and majors by what a visitor types: "econ sci", "BCom", "3521" or "physics".
import { KINDS, canAddMajor, kindOf } from "./major-choice.js";

const wordsIn = (text) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

// Every word typed has to start a word of the name, in any order.
const matches = (typed, text) => {
  const words = wordsIn(text);
  return typed.every((start) => words.some((word) => word.startsWith(start)));
};

const countWords = ({ title }) => wordsIn(title).length;

// Gives [{ code, title, name, units, major }], best first: the shorter the title, the less of it is
// something the visitor didn't ask for. `name` is the short one, such as
// "BCom / BEc". `major` is set when only one of the degree's majors matches what was typed.
export function findDegrees({ degrees, programs, majors }, query) {
  const typed = wordsIn(query);
  const found = Object.entries(degrees).map(([code, degree]) => {
    const parts = degree.programs.map((program) => programs[program]);
    const name = parts.map((part) => part.name).join(" / ");
    const otherNames = parts.map((part) => part.otherNames).join(" ");
    const isNamed = matches(typed, `${degree.title} ${name} ${otherNames} ${code}`);
    const major = isNamed
      ? undefined
      : degree.choices
          .filter((choice) => kindOf(choice) !== KINDS.honours)
          .flatMap((choice) => choice.majors)
          .map((majorCode) => majors[majorCode].title)
          .find((title) => matches(typed, title));
    return { code, title: degree.title, name, units: degree.units, major, isNamed };
  });
  return found
    .filter(({ isNamed, major }) => isNamed || major)
    .sort((a, b) => b.isNamed - a.isNamed || (typed.length && countWords(a) - countWords(b)))
    .map(({ isNamed: _, ...degree }) => degree);
}

// The majors, minors or honours years that can still be added in one half of a degree, in the lists
// UNSW has them in. Gives [{ name, caution, majors: [{ code, title, units }] }], without the lists
// that have nothing to add.
export function findMajors(
  { degrees, majors },
  { degree, program, chosen, kind = KINDS.major },
  query,
) {
  const typed = wordsIn(query);
  const { choices } = degrees[degree];
  const isHonours = (code) =>
    choices.some((choice) => kindOf(choice) === KINDS.honours && choice.majors.includes(code));
  // UNSW doesn't allow a minor with the same name as the major. An honours year usually has it.
  const titles = chosen.filter((code) => !isHonours(code)).map((code) => majors[code].title);
  const canAdd = (code) =>
    (kind === KINDS.honours || !titles.includes(majors[code].title)) &&
    canAddMajor(degrees[degree], chosen, code);
  return choices
    .filter((choice) => choice.program === program && kindOf(choice) === kind)
    .map((choice) => ({
      name: choice.name,
      caution: choice.caution,
      majors: choice.majors
        .filter(canAdd)
        .map((code) => ({ code, title: majors[code].title, units: majors[code].units }))
        .filter(({ code, title }) => matches(typed, `${title} ${majors[code].name} ${code}`)),
    }))
    .filter((list) => list.majors.length);
}
