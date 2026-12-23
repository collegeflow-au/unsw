// Whether the chosen majors fit the degree together: how far they go over its UOC, and which of their
// courses give no credit beside each other.
import { UNITS_PER_COURSE, combineSources } from "./combination-rules.js";
import { isMinor } from "./major-choice.js";
import { measureRoom, planCourses } from "./study-plan.js";

// Gives { over, clashes }: UOC beyond the degree's own, and pairs such as "BEES2041 and MATH2801"
// that nothing in the Handbook's lists gets around. `courses` is the page's courses.
export function fitMajors(data, { degree, majors, courses }) {
  const chosen = majors.filter((code) => !isMinor(code));
  const { sources, rules } = combineSources(data, { degree, majors: chosen });
  const { exclusions } = data;
  const unitsOf = (code) => courses[code]?.units ?? UNITS_PER_COURSE;
  const plan = planCourses(sources, rules, { unitsOf, exclusions });
  const { free } = measureRoom(data.degrees[degree], sources, plan, { unitsOf, rules });
  const taken = [...plan.courses.keys()];
  return {
    over: Math.max(0, -free),
    clashes: taken.flatMap((code) =>
      (exclusions[code] ?? [])
        .filter((other) => code < other && taken.includes(other))
        .map((other) => `${code} and ${other}`),
    ),
  };
}
