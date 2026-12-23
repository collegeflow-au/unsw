// Turns the tokens of one sentence into a tree of "all of these" and "any of these". English is
// often unclear about which words belong together ("A or B and C"), so every rule used to settle
// that is named in `doubts`. When no rule settles it, there is no tree and a person has to read it.

export const isGroup = (node) => Boolean(node.all || node.any);
const partsOf = (node) => node.all ?? node.any;

export function join(kind, nodes) {
  const flat = nodes.flatMap((node) => node[kind] ?? [node]);
  return flat.length > 1 ? { [kind]: flat } : flat[0];
}

const coursesIn = (node) =>
  isGroup(node) ? partsOf(node).flatMap(coursesIn) : node.type === "course" ? [node] : [];

// The subject of a course or of alternative courses, or null for anything else. Diploma courses stand in for the
// subject beside them, so they fit anywhere.
function subjectOf(node) {
  if (node.all || (!isGroup(node) && node.type !== "course")) return null;
  if (isGroup(node) && partsOf(node).some((part) => subjectOf(part) === null)) return null;
  const subjects = new Set(coursesIn(node).map(({ code }) => code.slice(0, 4)));
  subjects.delete("DPST");
  return subjects.size > 1 ? null : ([...subjects][0] ?? "");
}

function areAlike(nodes) {
  const subjects = nodes.map(subjectOf);
  if (subjects.includes(null)) return false;
  return new Set(subjects.filter(Boolean)).size <= 1;
}

class Unclear extends Error {}

// ---------- One run of parts, such as "A, B or C and D" ----------

// Cuts the run where `isCut` says so. Gives a list of shorter runs.
function cut({ nodes, seams }, isCut) {
  const runs = [{ nodes: [nodes[0]], seams: [] }];
  seams.forEach((seam, at) => {
    if (isCut(seam)) runs.push({ nodes: [nodes[at + 1]], seams: [] });
    else {
      runs.at(-1).nodes.push(nodes[at + 1]);
      runs.at(-1).seams.push(seam);
    }
  });
  return runs;
}

const isStrong = (seam) => seam.isStrong;
const isBareComma = (seam) => seam.type === ",";

function settleCommas(run, kind, doubts) {
  const last = run.seams.at(-1);
  const isPlainList = run.seams.slice(0, -1).every(isBareComma) && last.type === kind;
  if (kind === "and") return join("all", run.nodes);
  if (isPlainList) {
    if (!areAlike(run.nodes)) doubts.add("list");
    return join("any", run.nodes);
  }
  // "BABS1201, CHEM1011 or CHEM1031, PHYS1121 or PHYS1131": here a comma means "and".
  const groups = cut(run, isBareComma).map((part) => join("any", part.nodes));
  const subjects = groups.map(subjectOf);
  if (subjects.every(Boolean) && new Set(subjects).size === subjects.length) {
    doubts.add("commas");
    return join("all", groups);
  }
  // "MATH1131 or MATH1141, MATH1231 or MATH1241" could be one list, or one of each pair.
  throw new Unclear("commas between alternatives");
}

function settleMixed(run, doubts) {
  // The commas of "A or B, C or D, and E or F" stand for the "and" at its end.
  const joining = run.seams.filter((seam) => seam.hasComma && !isBareComma(seam));
  const withComma = new Set(joining.map((seam) => seam.type));
  const isWider = (seam) => isBareComma(seam) || seam.hasComma;
  const without = new Set(run.seams.filter((seam) => !isWider(seam)).map((seam) => seam.type));
  const runs = cut(run, isWider);
  // "A, B, or C and D" doesn't say whether D goes with all of them, so the last group isn't enough.
  const isGrouped =
    !run.seams.some(isBareComma) || runs.slice(0, -1).some((part) => part.nodes.length > 1);
  // "A or B, and C": the comma marks the wider joint.
  if (isGrouped && withComma.size === 1 && !without.has([...withComma][0])) {
    const [type] = withComma;
    doubts.add("comma");
    return join(
      type === "and" ? "all" : "any",
      runs.map((part) => settle(part, doubts)),
    );
  }
  if (run.seams.some(isBareComma)) throw new Unclear("commas, and, or without brackets");
  // "MATH1131 or MATH1141 and PHYS1121 or PHYS1131": alternatives are about the same subject.
  const groups = cut(run, (seam) => seam.type === "and");
  const alternatives = cut(run, (seam) => seam.type === "or");
  const areSubjects = groups.every((group) => group.nodes.length < 2 || areAlike(group.nodes));
  const areEqual =
    new Set(alternatives.map((group) => group.nodes.length)).size === 1 &&
    alternatives[0].nodes.every((_, at) => areAlike(alternatives.map((group) => group.nodes[at])));
  if (areSubjects === areEqual) throw new Unclear("and, or without brackets");
  doubts.add("subjects");
  return areSubjects
    ? join(
        "all",
        groups.map((group) => join("any", group.nodes)),
      )
    : join(
        "any",
        alternatives.map((group) => join("all", group.nodes)),
      );
}

export const MAYBE_ANY = "only commas between courses of one subject";

function settle(run, doubts) {
  if (run.nodes.length === 1) return run.nodes[0];
  if (run.seams.some(isStrong)) {
    const types = new Set(run.seams.filter(isStrong).map((seam) => seam.type));
    types.delete(";");
    if (types.size > 1) throw new Unclear("semicolons");
    const kind = types.has("or") ? "any" : "all";
    return join(
      kind,
      cut(run, isStrong).map((part) => settle(part, doubts)),
    );
  }
  const kinds = new Set(run.seams.map((seam) => seam.type));
  const hasCommas = kinds.delete(",");
  if (!kinds.size) {
    // "MATH1131, 48 UOC" asks for both. Courses of one subject could also stand for each other.
    const isOneSubject = run.nodes.every((node) => subjectOf(node) !== null) && areAlike(run.nodes);
    doubts.add(isOneSubject ? MAYBE_ANY : "only commas");
    return join("all", run.nodes);
  }
  if (kinds.size > 1) return settleMixed(run, doubts);
  const [kind] = kinds;
  if (hasCommas) return settleCommas(run, kind, doubts);
  return join(kind === "and" ? "all" : "any", run.nodes);
}

// ---------- "Either", "both", "one of the following" ----------

// How far a word such as "both" reaches from place `at`, and how it joins what it reaches.
function readReach({ nodes, seams }, at, amount) {
  let end = at;
  const next = () => seams[end]?.type;
  const isFree = () => end < seams.length && !seams[end].isStrong && !nodes[end + 1].amount;
  if (amount === "both") {
    while (isFree() && next() === ",") end++;
    if (isFree() && next() === "and") end++;
    return { end, kind: "all" };
  }
  if (amount === "all") {
    while (isFree() && next() !== "or") end++;
    return { end, kind: "all" };
  }
  while (isFree() && next() !== "and") end++;
  // "One of A, B and C" still means any one of the three.
  const isListed = amount === "any" && seams.slice(at, end).some(isBareComma);
  if (isListed && isFree() && areAlike([...nodes.slice(at, end + 1), nodes[end + 1]].map(bare)))
    end++;
  return { end, kind: "any" };
}

const bare = (node) => node.node ?? node;

function gather(run) {
  const nodes = [];
  const seams = [];
  for (let at = 0; at < run.nodes.length; at++) {
    const { amount } = run.nodes[at];
    const { end, kind } = amount ? readReach(run, at, amount) : { end: at };
    nodes.push(kind ? join(kind, run.nodes.slice(at, end + 1).map(bare)) : bare(run.nodes[at]));
    if (end < run.seams.length) seams.push(run.seams[end]);
    at = end;
  }
  return { nodes, seams };
}

// ---------- Marks ----------

// "A, B or C, each with a mark of 70"
function markEach(run, mark, doubts) {
  if (run.seams.some((seam) => seam.type === "and")) doubts.add("marks");
  run.nodes
    .map(bare)
    .flatMap(coursesIn)
    .forEach((course) => (course.mark ??= mark));
}

// "A mark of 70 in A or B" is about both. "PHYS1121 or PHYS1131 with a credit" may be too.
function spreadMarks(run, doubts) {
  run.nodes.forEach((entry, at) => {
    const node = bare(entry);
    const before = bare(run.nodes[at - 1] ?? {});
    const isJoined = at > 0 && run.seams[at - 1].type === "or" && !run.seams[at - 1].hasComma;
    if (node.type !== "course" || before.type !== "course") return;
    if (before.isMarkBefore && !node.mark && isJoined) {
      node.mark = before.mark;
      node.isMarkBefore = true;
      doubts.add("marks");
    }
    if (node.isMarkInWords && !before.mark && isJoined) doubts.add("marks");
  });
}

// ---------- A sentence ----------

const SEAMS = ["and", "or", ",", ";"];

function readRun(tokens, doubts) {
  const run = { nodes: [], seams: [] };
  let amount;
  let seam;
  const add = (node) => {
    if (run.nodes.length && !seam) throw new Unclear("two parts with nothing between them");
    if (run.nodes.length) run.seams.push(seam);
    run.nodes.push(amount ? { amount, node } : node);
    amount = seam = undefined;
  };
  while (tokens.length) {
    const token = tokens.shift();
    if (token.type === ")") return run;
    if (token.type === "(") {
      const inside = readRun(tokens, doubts);
      if (inside.nodes.length) add(finish(inside, doubts));
    } else if (token.type === "quantifier") amount = token.amount;
    else if (token.type === "each") markEach(run, token.mark, doubts);
    else if (!SEAMS.includes(token.type)) add({ ...token });
    else if (run.nodes.length) seam = readSeam(seam, token);
  }
  return run;
}

// "; and" and ", or" arrive as two tokens when something stood between them.
function readSeam(before, token) {
  if (!before)
    return {
      type: token.type,
      hasComma: token.hasComma,
      isStrong: token.type === ";",
      isIncluding: token.isIncluding,
    };
  if (before.type !== ";" && before.type !== "," && before.type !== token.type)
    throw new Unclear("two joining words in a row");
  return {
    type: SEAMS.indexOf(token.type) < 2 ? token.type : before.type,
    hasComma: before.hasComma || before.type === ",",
    isStrong: before.isStrong || token.type === ";",
    isIncluding: before.isIncluding || token.isIncluding,
  };
}

function finish(run, doubts) {
  const at = run.seams.findIndex((seam) => seam.isIncluding);
  if (at >= 0) {
    // "12 UOC of maths including A or B": what follows is one condition.
    const first = { nodes: run.nodes.slice(0, at + 1), seams: run.seams.slice(0, at) };
    const rest = { nodes: run.nodes.slice(at + 1), seams: run.seams.slice(at + 1) };
    // "84 UOC including A, B, C or D" may ask for A and B, and leave the choice to the last two.
    const isPlain = rest.nodes.every((node) => !node.amount);
    if (isPlain && rest.seams.some(isBareComma) && rest.seams.some(({ type }) => type === "or"))
      throw new Unclear("commas and or after 'including'");
    return join("all", [finish(first, doubts), finish(rest, doubts)]);
  }
  spreadMarks(run, doubts);
  return settle(gather(run), doubts);
}

// Gives { tree, doubts }, or { problem } when the sentence can't be read.
export function readTree(tokens) {
  const doubts = new Set();
  const depth = tokens.reduce((total, { type }) => total + (type === "(") - (type === ")"), 0);
  if (depth) return { problem: "a bracket is missing" };
  try {
    const run = readRun([...tokens], doubts);
    return run.nodes.length
      ? { tree: finish(run, doubts), doubts: [...doubts] }
      : { problem: "nothing in it" };
  } catch (error) {
    if (error instanceof Unclear) return { problem: error.message };
    throw error;
  }
}
