// Turns the degrees that src/faculties/ holds into the files that src/degrees/ would have for them,
// so that the page covers every degree without anyone writing it out again. src/degrees/ comes first:
// a degree or program that it describes itself is left alone.

const CANBERRA = "canberra"; // UNSW Canberra has degrees of its own, which the page leaves out

const linesOf = (text) => text.split("\n").filter((line) => line.trim());

// A file of "[CODE] Title" sections as a Map from code to { heading, rows }.
function readSections(lines) {
  const sections = new Map();
  for (const line of lines) {
    const [, code] = line.match(/^\[(\w+)\] /) ?? [];
    if (code) sections.set(code, { heading: line, rows: [] });
    else [...sections.values()].at(-1).rows.push(line);
  }
  return sections;
}

// lists.txt: what the page calls each of the Handbook's lists of majors and minors, with the limits
// that the Handbook gives in words. "unlisted" rows are for halves that may have minors of which
// the Handbook doesn't say which.
function readLists(text) {
  const names = new Map();
  const unlisted = new Map();
  for (const line of linesOf(text)) {
    const [program, kind, ...rest] = line.split("|");
    if (kind === "unlisted") unlisted.set(program, `${program}|${rest.join("|")}`);
    else names.set(`${program}|${kind}|${rest[0]}`, rest.slice(1).join("|"));
  }
  return { names, unlisted };
}

// "3502|Commerce Majors|1-2|ACCTA1" under the page's own name for the list. A major is left out of
// a program's later lists, so that it counts towards one limit.
function renameList(row, kind, { names, listed, leftOut }) {
  const [program, name, range, codes] = row.split("|");
  if (!codes) return row;
  const [ownName, ...endings] = (names.get(`${program}|${kind}|${name}`) ?? name).split("|");
  const fresh = codes
    .split(" ")
    .filter((code) => !listed.has(`${program} ${code}`) && !leftOut.has(code));
  for (const code of fresh) listed.add(`${program} ${code}`);
  return [program, ownName, range, fresh.join(" "), ...endings].join("|");
}

function writeDegree({ heading, rows }, minors, { names, unlisted, leftOut }) {
  const listed = new Set();
  const rename = (kind) => (row) => renameList(row, kind, { names, listed, leftOut });
  const majorRows = rows.map(rename("major"));
  const minorRows = minors.map(rename("minor"));
  const programs = [...new Set(rows.map((row) => row.split("|")[0]))];
  const isDouble = programs.length > 1;
  const extraRows = programs
    .filter((code) => isDouble && unlisted.has(code))
    .filter((code) => !minorRows.some((row) => row.startsWith(`${code}|`)))
    .map((code) => unlisted.get(code));
  return [heading, ...majorRows, ...minorRows, ...extraRows].join("\n");
}

// left-out.txt says which degrees and minors the page doesn't have, and why.
// `readFaculties(name, leftOut)` gives the lines of one kind of file over the faculties
// but one. `own` is
// the text of the files in src/degrees/. Gives { degrees, programs, combinations } to add to them.
export function writeFacultyDegrees(own, readFaculties) {
  const readAll = (name) => readFaculties(name, CANBERRA);
  const ownDegrees = readSections(linesOf(own.degrees));
  const leftOut = new Set(linesOf(own.leftOut).map((line) => line.split("=")[0]));
  const minors = readSections(readAll("degree-minors"));
  const lists = readLists(own.lists);

  const added = [...readSections(readAll("degrees"))].filter(
    ([code]) => !ownDegrees.has(code) && !leftOut.has(code),
  );
  const degrees = added.map(([code, section]) =>
    writeDegree(section, minors.get(code)?.rows ?? [], { ...lists, leftOut }),
  );

  const ownPrograms = readSections(linesOf(own.programs));
  const needed = new Set(added.flatMap(([, { rows }]) => rows.map((row) => row.split("|")[0])));
  const programs = [...readSections(readAll("programs"))]
    .filter(([code]) => needed.has(code) && !ownPrograms.has(code))
    .map(([, { heading, rows }]) => [heading, ...rows].join("\n"));

  const codes = new Set(added.map(([code]) => `degree:${code}`));
  const combinations = readAll("combinations").filter((line) =>
    line
      .split("|")[1]
      ?.split(" ")
      .some((term) => codes.has(term)),
  );
  return {
    degrees: degrees.join("\n\n"),
    programs: programs.join("\n\n"),
    combinations: combinations.join("\n"),
  };
}
