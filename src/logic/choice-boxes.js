// The choices in a minor, drawn as one box each. A minor can list 30 electives, so only the options
// the visitor has marked are drawn as courses of their own.
import { nameChoiceBox } from "./catalogue.js";
import { countInCourses, isDrawnGroup } from "./combination-rules.js";
import { assignCourses } from "./course-assignment.js";
import { levelOf } from "./levels.js";
import { isMinor } from "./major-choice.js";

// The box goes in the column most of its options belong to.
function findMiddleLevel(codes) {
  const levels = codes.map(levelOf).sort();
  return levels[Math.floor(levels.length / 2)];
}

// Gives { drawn, choiceBoxes }.
//   drawn: the sources, with each choice in a minor cut down to its marked options
//   choiceBoxes: a Map from id to { source, group, codes, heading }. The heading is lines of
//     words
export function boxChoices(sources, marked) {
  const choiceBoxes = new Map();
  const boxGroup = (source, group) => {
    if (group.kind === "core") return [group];
    const { codes, units } = group;
    const id = nameChoiceBox(findMiddleLevel(codes), choiceBoxes.size + 1);
    const heading = [source.name, `pick ${countInCourses(units)} of ${codes.length}`];
    choiceBoxes.set(id, { source, group, codes, heading });
    const taken = codes.filter((code) => marked.includes(code));
    return taken.length ? [{ ...group, kind: "elective", codes: taken }] : [];
  };
  const drawn = sources.map((source) =>
    isMinor(source.code)
      ? { ...source, groups: source.groups.flatMap((group) => boxGroup(source, group)) }
      : source,
  );
  return { drawn, choiceBoxes };
}

// The courses, and the boxes, that are on the chart only because of a minor.
export function findMinorOnly(drawn, choiceBoxes) {
  const listCodes = (wantsMinors) =>
    drawn
      .filter(({ code }) => isMinor(code) === wantsMinors)
      .flatMap(({ groups }) => groups.filter(isDrawnGroup).flatMap(({ codes }) => codes));
  const others = new Set(listCodes(false));
  return new Set([...listCodes(true).filter((code) => !others.has(code)), ...choiceBoxes.keys()]);
}

// How many of the chosen courses count in each group of a minor, as a Map. A course in two lists
// counts in one of them, and limits such as "only one of these" hold.
export function countChosen({ groups, units }, isChosen) {
  const isSet = new Set(
    groups.filter(({ kind }) => kind === "core").flatMap((group) => group.codes),
  );
  const { picks } = assignCourses(groups, {
    units,
    placesFor: (code) =>
      isSet.has(code) || isChosen(code) ? [{ id: `has ${code}`, cost: 0 }] : [],
  });
  return new Map(
    groups.map((group) => [group, picks.filter((pick) => pick.group === group).length]),
  );
}
