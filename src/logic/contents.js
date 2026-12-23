// Chooses what the chart shows: which courses, which "Any 1 of" boxes, and the arrows between them.
// A view is { listed, showsConnected, chain, showsHonours, widenCondition }: the courses the degree
// and majors list, with or without every course those build on, or else one course's chain. The
// last adds the degree's stand-ins to a condition: see stand-ins.js.
import { codeOf, codesIn, markOf, partsOf, requiredParts } from "./expressions.js";
import { HONOURS_LEVEL, levelOf } from "./levels.js";

const OTHER_CONDITION = "a condition";
// A longer list is set in two columns, unless one of its options is a combination.
export const LONGEST_SINGLE_COLUMN = 4;

function chooseCourses(catalogue, { listed, showsConnected, chain, showsHonours }) {
  if (chain) {
    const linked = [chain, ...catalogue.traceBack(chain), ...catalogue.traceForward(chain)];
    const keepsHonours = showsHonours || levelOf(chain) === HONOURS_LEVEL;
    return new Set(keepsHonours ? linked : linked.filter((code) => levelOf(code) < HONOURS_LEVEL));
  }
  const earlier = showsConnected ? listed.flatMap((code) => [...catalogue.traceBack(code)]) : [];
  return new Set([...listed, ...earlier]);
}

// Reads options for a list box: which ones the chart can speak of, and how they are worded.
function createOptionReader(catalogue) {
  function isPossible(expression) {
    if (typeof expression === "string") return catalogue.canBeDrawn(codeOf(expression));
    if (expression.condition) return true;
    return expression.any ? expression.any.some(isPossible) : expression.all.every(isPossible);
  }

  // One option as it reads in the list: "MATH1141 + (COMM1190 or ECON1203)".
  function describe(expression, isNested) {
    if (typeof expression === "string") {
      const mark = markOf(expression);
      return codeOf(expression) + (mark ? ` (${mark})` : "");
    }
    if (expression.condition) return OTHER_CONDITION;
    const options = describeAll(partsOf(expression), true);
    const text = options.join(expression.any ? " or " : " + ");
    return expression.any && isNested && options.length > 1 ? `(${text})` : text;
  }

  const describeAll = (expressions, isNested) => [
    ...new Set(expressions.filter(isPossible).map((part) => describe(part, isNested))),
  ];

  return { isPossible, describeAll };
}

// Turns conditions into boxes and arrows. Alternatives become one list box, so that several ways in
// reach a course as a single line.
function createCollector(catalogue, { chosen, widenCondition = (condition) => condition }) {
  const { isPossible, describeAll } = createOptionReader(catalogue);
  const lists = [];
  const listIds = new Map();
  const arrows = [];
  const seen = new Set();

  const isDrawn = (code) => catalogue.canBeDrawn(code) && chosen.has(code);

  function addArrow(from, to, kind) {
    const key = `${from}>${to}${kind}`;
    if (from === to || seen.has(key)) return;
    seen.add(key);
    arrows.push({ from, to, kind });
  }

  function addList(options, level) {
    // The same alternatives in the same level share one box.
    const key = level + JSON.stringify(options.map((option) => JSON.stringify(option)).sort());
    if (listIds.has(key)) return listIds.get(key);
    const id = `J${lists.length + 1}`;
    listIds.set(key, id);

    const isCombination = options.length === 1;
    const texts = describeAll(isCombination ? partsOf(options[0]) : options, isCombination).sort(
      (a, b) => (a === OTHER_CONDITION) - (b === OTHER_CONDITION),
    );
    lists.push({
      id,
      title: isCombination ? "All of" : "Any 1 of",
      options: texts,
      hasTwoColumns:
        texts.length > LONGEST_SINGLE_COLUMN && !texts.some((text) => text.includes(" + ")),
    });
    for (const option of options)
      for (const code of codesIn(option)) if (isDrawn(code)) addArrow(code, id, "alternative");
    return id;
  }

  // The box that stands for a condition, or null if there's nothing of it to draw.
  function boxFor(expression, level) {
    if (typeof expression === "string") {
      const code = codeOf(expression);
      return isDrawn(code) ? code : null;
    }
    if (expression.condition) return null;
    const options = expression.any.filter(isPossible);
    if (!options.length) return null;
    const [only] = options;
    if (options.length === 1 && (typeof only === "string" || only.any)) return boxFor(only, level);
    if (!options.some((option) => codesIn(option).size)) return null;
    return addList(options, level);
  }

  function addCourse(code) {
    const course = catalogue.courses[code];
    if (!course) return;
    for (const [expression, kind] of [
      [course.prerequisites, "required"],
      [course.corequisites, "same-term"],
    ])
      for (const part of requiredParts(widenCondition(expression))) {
        const box = boxFor(part, levelOf(code));
        if (box) addArrow(box, code, kind);
      }
  }

  return { lists, arrows, addCourse };
}

export function collectContents(catalogue, view) {
  const chosen = chooseCourses(catalogue, view);
  const { lists, arrows, addCourse } = createCollector(catalogue, {
    chosen,
    widenCondition: view.widenCondition,
  });
  chosen.forEach(addCourse);
  return { courses: [...chosen].sort(), lists, arrows };
}
