// The link that carries a plan to another browser or device: writes a plan as the end of a web
// address, and reads it back.
//
// It looks like "#plan=1&degree=3543&majors=FINSA1&show=honours&done=ECON1101.1102&courses=2". What
// follows a # is never sent to a server, so a plan is only ever seen by whoever has its link. It has
// no characters that chat apps turn into bold or italics, and it ends in a number, because they
// leave a full stop or a dash at the end out of the link.

// Links stay in people's messages for years. A page that can no longer read this form, or reads it
// differently, needs a new number here and a way to go on reading the old one.
const LINK_VERSION = "1";

// The names in a link, kept apart from the names in the code so that those can change. The first links
// could also say "alternatives", for a button that is gone. Don't use that word for anything else.
const LINK_SETTINGS = {
  showsConnected: "connected",
  showsHonours: "honours",
  showsPlanned: "planned",
};
const LINK_MARKS = { done: "done", now: "now", plan: "next" };

const COURSE_CODE = /^([A-Z]{4})?(\d{4})$/;
const DEGREE_OR_MAJOR = /^[A-Z0-9]+$/;

// ECON1101, ECON1102 and MATH1131 become "ECON1101.1102.MATH1131".
function abbreviateCourses(codes) {
  let latest = "";
  return [...codes]
    .sort()
    .map((code) => {
      const subject = code.slice(0, 4);
      const isSame = subject === latest;
      latest = subject;
      return isSame ? code.slice(4) : code;
    })
    .join(".");
}

function expandCourses(text) {
  let latest = "";
  return text.split(".").flatMap((part) => {
    const [, subject = latest, number] = COURSE_CODE.exec(part) ?? [];
    latest = subject;
    return number && subject ? [subject + number] : [];
  });
}

// A plan is { degree, majors, settings, look, marks }: `settings` says which buttons are on, as in
// { showsConnected: true }, and `marks` is as in saved-marks.js.
export function writePlan({ degree, majors, settings, look, marks }) {
  const codes = Object.keys(marks);
  const parts = [
    ["plan", LINK_VERSION],
    ["degree", degree],
    ["majors", majors.join(".")],
    [
      "show",
      Object.keys(LINK_SETTINGS)
        .filter((name) => settings[name])
        .map((name) => LINK_SETTINGS[name])
        .join("."),
    ],
    ["look", look],
    ...Object.entries(LINK_MARKS).map(([mark, name]) => [
      name,
      abbreviateCourses(codes.filter((code) => marks[code] === mark)),
    ]),
  ].filter(([, value]) => value);
  // Last, so that a link that lost its end can be told from a whole one.
  parts.push(["courses", codes.length]);
  return `#${parts.map((part) => part.join("=")).join("&")}`;
}

// Gives null when the end of the address isn't a plan, { problem: "newer" or "incomplete" } when it
// can't be read, or { plan }. Anyone can write a link, so what comes back has the right shape but may
// name degrees or courses that don't exist.
export function readPlan(ending) {
  // A chat app can take the full stop or bracket after a link to be part of it.
  const parts = new URLSearchParams(ending.replace(/^#/, "").replace(/[^A-Za-z0-9]+$/, ""));
  if (!parts.has("plan")) return null;
  if (parts.get("plan") !== LINK_VERSION) return { problem: "newer" };

  const listOf = (name) => (parts.get(name) ?? "").split(".");
  const marked = Object.entries(LINK_MARKS).flatMap(([mark, name]) =>
    expandCourses(parts.get(name) ?? "").map((code) => [code, mark]),
  );
  if (parts.get("courses") !== String(marked.length)) return { problem: "incomplete" };
  const shown = listOf("show");
  return {
    plan: {
      degree: listOf("degree").find((code) => DEGREE_OR_MAJOR.test(code)) ?? null,
      majors: listOf("majors").filter((code) => DEGREE_OR_MAJOR.test(code)),
      settings: Object.fromEntries(
        Object.entries(LINK_SETTINGS).map(([name, word]) => [name, shown.includes(word)]),
      ),
      look: ["light", "dark"].find((look) => look === parts.get("look")) ?? null,
      marks: Object.fromEntries(marked),
    },
  };
}
