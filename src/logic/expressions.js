// Questions about one entry condition. A condition is a tree made of:
//   "ECON1101"            a course
//   "ECON1101:CR"         a course with a mark, here a credit
//   { condition: "..." }  anything that isn't a course, in words
//   { any: [...] }        one of these is enough
//   { all: [...] }        every one of these is needed

const isCourse = (expression) => typeof expression === "string";

export const codeOf = (course) => course.slice(0, 8);
export const markOf = (course) => course.split(":")[1];
export const partsOf = (expression) => expression.any || expression.all;

// Every course code named anywhere in the condition.
export function codesIn(expression, found = new Set()) {
  if (!expression) return found;
  if (isCourse(expression)) found.add(codeOf(expression));
  else (partsOf(expression) || []).forEach((part) => codesIn(part, found));
  return found;
}

// Can courses alone, with no mark or other condition, meet this?
export function needsOnlyCourses(expression) {
  if (!expression) return true;
  if (isCourse(expression)) return !markOf(expression);
  if (expression.condition) return false;
  return expression.any
    ? expression.any.some(needsOnlyCourses)
    : expression.all.every(needsOnlyCourses);
}

// Does it mention a mark or another condition anywhere, even as one of several ways in?
export function mentionsMore(expression) {
  if (!expression) return false;
  if (isCourse(expression)) return Boolean(markOf(expression));
  return Boolean(expression.condition) || partsOf(expression).some(mentionsMore);
}

// The parts that must all be met. A condition that isn't an "all of these" is its own only part.
export function requiredParts(expression) {
  if (!expression) return [];
  return expression.all || [expression];
}

export function readUnits(words) {
  const match = words.match(/(\d+) UOC/);
  return match ? Number(match[1]) : 0;
}

// Units of credit needed first, or 0.
export function unitsNeeded(expression) {
  for (const part of requiredParts(expression)) {
    const units = part.condition ? readUnits(part.condition) : 0;
    if (units) return units;
  }
  return 0;
}

// How far the marked courses meet a condition. The numbers put the answers in order.
export const PROGRESS = { notYet: 0, checkYourself: 1, met: 2 };

export function progressTowards(expression, marks) {
  if (!expression) return PROGRESS.met;
  if (isCourse(expression)) {
    if (!marks[codeOf(expression)]) return PROGRESS.notYet;
    return markOf(expression) ? PROGRESS.checkYourself : PROGRESS.met;
  }
  if (expression.condition) return PROGRESS.checkYourself;
  if (expression.all)
    return Math.min(...expression.all.map((part) => progressTowards(part, marks)));
  // Courses decide between alternatives, since the page can't know about anything else.
  const courses = expression.any.filter((part) => !part.condition);
  return courses.length
    ? Math.max(...courses.map((part) => progressTowards(part, marks)))
    : PROGRESS.checkYourself;
}
