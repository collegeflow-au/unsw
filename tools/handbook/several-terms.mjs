// Courses that a student enrols in again each term until they are finished, such as a thesis. The
// Handbook gives the units of one term, and only its overview says how many terms there are.

const NUMBERS = { two: 2, three: 3, four: 4, six: 6 };
const readNumber = (word) => Number(word) || NUMBERS[word.toLowerCase()];

// Each gives the units for all the terms together.
const WAYS = [
  // "You will enrol in 6 UOC in each of two successive terms"
  [
    /enrol in (?<each>\d+) UOC in (?:each of )?(?<times>\w+) successive terms/i,
    ({ each, times }) => Number(each) * readNumber(times),
  ],
  // "Taken across three terms for a total of 36 UOC", "enrol three times for a total of 48 UoC"
  [/\b(?:terms|three times)\b.*? total of (?<total>\d+) UOC/i, ({ total }) => Number(total)],
  // "a multi-term course run over 3-terms for a total UOC of 18", "this course is 18 UOC in total"
  [
    /\b(?:run over \S+ ?terms for a total UOC of|this course is) (?<total>\d+)(?: UOC in total)?/i,
    ({ total }) => Number(total),
  ],
  // "It requires enrolment each term, for 3 terms (16UOC each term)"
  [
    /for (?<times>\w+) terms \((?<each>\d+) ?UOC each term\)/i,
    ({ times, each }) => readNumber(times) * Number(each),
  ],
  // "Students are enrolled in the course over six terms (6 x 8 UoC)"
  [
    /enrolled in the course over \w+ terms \((?<times>\d) x (?<each>\d+) UOC\)/i,
    ({ times, each }) => Number(times) * Number(each),
  ],
  // "HLTH4009 + 3 x HLTH4010", "students will need to enrol in AVIA4003 over 3 Terms"
  [
    /(?<times>\d) x (?<code>[A-Z]{4}\d{4})/,
    ({ times, code }, course) => code === course.code && Number(times) * course.units,
  ],
  [
    /enrol in (?<code>[A-Z]{4}\d{4}) over (?<times>\w+) terms/i,
    ({ times, code }, course) => code === course.code && readNumber(times) * course.units,
  ],
  // "The Honours full-time program is run over three terms", "run over two consecutive terms"
  [
    /\brun (?:part-time )?over (?<times>\w+) (?:consecutive )?terms/i,
    ({ times }, course) => readNumber(times) * course.units,
  ],
];

// "FINS3202 Industry Placement 2 in two terms for a total of 12 units of credit", which the pages of
// the degrees and majors say.
const SAID_ELSEWHERE =
  /(?<code>[A-Z]{4}\d{4})[^,.;]*? in (?:two|three) terms for a total of (?<total>\d+) (?:UOC|units of credit)/gi;

export const readTotalsElsewhere = (text) =>
  [...text.matchAll(SAID_ELSEWHERE)].map(({ groups }) => [groups.code, Number(groups.total)]);

// The units a course is worth once finished, when it runs over several terms.
export function readTotalUnits(course, sentences) {
  for (const sentence of sentences.filter((words) => !/enrolment pattern/i.test(words)))
    for (const [pattern, count] of WAYS) {
      const { groups } = sentence.match(pattern) ?? {};
      const total = groups && count(groups, course);
      if (total > course.units && total % course.units === 0) return total;
    }
  return undefined;
}
