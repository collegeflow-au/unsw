// Finds the arrows that link a set of courses to each other, for showing a visitor's own courses apart
// from the rest.

// An arrow counts when it runs from one of the courses to another, either straight or through a list
// box such as "Any 1 of". `isCourse` tells a course from a list box.
export function findArrowsBetween(courses, arrows, isCourse) {
  const isChosen = (id) => courses.has(id);
  const intoLists = arrows.filter(({ from, to }) => isChosen(from) && !isCourse(to));
  const outOfLists = arrows.filter(({ from, to }) => !isCourse(from) && isChosen(to));
  const filled = new Set(intoLists.map(({ to }) => to));
  const needed = new Set(outOfLists.map(({ from }) => from));
  return [
    ...arrows.filter(({ from, to }) => isChosen(from) && isChosen(to)),
    ...intoLists.filter(({ to }) => needed.has(to)),
    ...outOfLists.filter(({ from }) => filled.has(from)),
  ];
}
