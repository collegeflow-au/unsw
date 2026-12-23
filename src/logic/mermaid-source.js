// Writes the chart as Mermaid code: once for drawing it here, and once for people to copy.
import { LEVEL_NAMES, levelOf } from "./levels.js";

const ARROWS = { required: "-->", alternative: "-.->", "same-term": "--o" };

export const handbookAddress = (code) =>
  `https://www.handbook.unsw.edu.au/undergraduate/courses/2027/${code}`;

// Mermaid reads a quote mark as the end of a label, so quotes need its own code for them.
export const escapeTitle = (title) => title.replace(/"/g, "#quot;").replace(/&/g, "&amp;");

const writeArrows = (arrows) => arrows.map(({ from, to, kind }) => `${from} ${ARROWS[kind]} ${to}`);

// For drawing. The two label functions give the HTML inside each box.
export function writeForDrawing({ courses, lists, arrows }, { labelCourse, labelList }) {
  return [
    "flowchart LR",
    ...courses.map((code) => `${code}["${labelCourse(code)}"]`),
    ...lists.map((list) => `${list.id}["${labelList(list)}"]`),
    ...writeArrows(arrows),
  ].join("\n");
}

// For copying into another Mermaid page, so it carries its own colours and links. `choiceBoxes` are
// the ones that stand among the courses: see choice-boxes.js.
export function writeForCopying(contents, catalogue, colours) {
  const { courses, lists, arrows, choiceBoxes = new Map() } = contents;
  const { black, white, yellow, toDo } = colours;

  const styleOf = (code) => {
    if (!catalogue.courses[code]) return "g";
    return catalogue.isOpenWithCoursesAlone(code) ? "b" : "o";
  };
  const titleOf = (code) => escapeTitle(catalogue.courses[code]?.title ?? "");
  const writeList = (id, words) => `${id}["${words.join("<br/>")}"]:::j`;
  const writeCourse = (code) => {
    if (!choiceBoxes.has(code))
      return `${code}["<b>${code}</b><br/>${titleOf(code)}"]:::${styleOf(code)}`;
    const { heading, codes } = choiceBoxes.get(code);
    return writeList(code, [...heading.map(escapeTitle), ...codes]);
  };

  const writeLevel = ([level, name]) => {
    const inLevel = courses.filter((code) => levelOf(code) === Number(level));
    return inLevel.length
      ? [`subgraph L${level}["${name}"]`, ...inLevel.map(writeCourse), "end"]
      : [];
  };

  return [
    "flowchart LR",
    ...Object.entries(LEVEL_NAMES).flatMap(writeLevel),
    ...lists.map(({ id, title, options }) => writeList(id, [title, ...options])),
    ...writeArrows(arrows),
    ...courses
      .filter((code) => catalogue.courses[code])
      .map((code) => `click ${code} href "${handbookAddress(code)}" _blank`),
    `classDef b fill:${white},color:${black},stroke:${black}`,
    `classDef o fill:${white},color:${black},stroke:${toDo},stroke-width:3px`,
    `classDef j fill:${yellow},color:${black},stroke:${black}`,
  ].join("\n");
}
