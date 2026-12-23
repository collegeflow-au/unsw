// Which majors and minors can be chosen together in a degree.

// UNSW's limit on majors for each half of a degree, so four for a double degree, and the same again
// for minors. Some lists allow fewer.
const MOST_PER_PROGRAM = 2;

// "FINSA2" is a minor and "FINSA1" a major. "3502" is a degree.
export const isMinor = (code) => /^[A-Z]{5}2$/.test(code);

// The three kinds of list a degree has. An honours year is chosen like a major, but isn't one.
export const KINDS = { major: "major", honours: "honours year", minor: "minor" };
export function kindOf({ name, majors }) {
  if (isMinor(majors[0])) return KINDS.minor;
  return name === "Honours year" ? KINDS.honours : KINDS.major;
}

const countIn = (codes, majors) => majors.filter((major) => codes.includes(major)).length;

export function canAddMajor({ programs, choices, apart = [] }, majors, major) {
  const after = [...majors, major];
  const offeredBy = (program, kind) =>
    choices
      .filter((choice) => choice.program === program && kindOf(choice) === kind)
      .flatMap((choice) => choice.majors);
  // Some degrees have one limit for a list of majors and the minors together.
  const limitedWith = ({ program, sharesLimitWith = [] }) =>
    choices
      .filter((choice) => choice.program === program && sharesLimitWith.includes(choice.name))
      .flatMap((choice) => choice.majors);
  const isWithinProgram = (program) =>
    Object.values(KINDS).every(
      (kind) => countIn(offeredBy(program, kind), after) <= MOST_PER_PROGRAM,
    );
  // "A second major or up to two minors, but not both."
  const isBesideSecond = ({ program, majors: codes, insteadOf }) =>
    insteadOf &&
    countIn(codes, after) > 0 &&
    choices.some(
      (choice) =>
        choice.program === program &&
        choice.name === insteadOf &&
        countIn(choice.majors, after) > 1,
    );
  return (
    choices.every(
      (choice) => countIn([...choice.majors, ...limitedWith(choice)], after) <= choice.most,
    ) &&
    programs.every(isWithinProgram) &&
    !choices.some(isBesideSecond) &&
    !apart.some((lists) => lists.every((codes) => countIn(codes, after) > 0))
  );
}

// Majors to start with: where a degree needs one and offers only one, there is nothing to choose.
export const startingMajors = ({ choices }) =>
  choices
    .filter(({ least, majors }) => least && majors.length === 1)
    .flatMap(({ majors }) => majors);

// Chooses the honours year with the same name as a chosen major, where the degree offers one and
// none is chosen yet. `titleOf` gives a major's title.
export function addHonoursYear({ choices }, chosen, titleOf) {
  const titles = chosen.map(titleOf);
  const added = choices
    .filter((choice) => kindOf(choice) === KINDS.honours && !countIn(choice.majors, chosen))
    .map(({ majors }) => majors.find((code) => titles.includes(titleOf(code))))
    .filter(Boolean);
  return [...chosen, ...added];
}

// The wanted majors that this degree offers and allows together, in the order it lists them. The
// order they were chosen in makes no difference to the chart.
export function keepAllowedMajors(degree, wanted) {
  const offered = new Set(degree.choices.flatMap(({ majors }) => majors));
  return [...offered]
    .filter((major) => wanted.includes(major))
    .reduce((kept, major) => (canAddMajor(degree, kept, major) ? [...kept, major] : kept), []);
}

// The lists that still need a major chosen from them. A few need a minor, or a second major instead.
export const unmetChoices = (degree, majors) =>
  degree.choices.filter(({ program, majors: codes, least, orSecondFrom }) => {
    const chosen = countIn(codes, majors);
    if (!orSecondFrom) return chosen < least;
    const other = degree.choices.find(
      (choice) => choice.program === program && choice.name === orSecondFrom,
    );
    return !chosen && countIn(other.majors, majors) < 2;
  });
