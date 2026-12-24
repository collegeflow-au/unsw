// Takes a visitor's plan to another browser or device: "Copy my plan" makes a link, and opening the
// link brings the plan in. The link itself is written and read in logic/plan-link.js.
import { readPlan, writePlan } from "../logic/plan-link.js";
import { byId } from "./dom.js";
import { setUpInfoBubble } from "./info-bubble.js";
import { catalogue, degreeData } from "./page-data.js";
import { setUpPlanDialog, showPlanDialog } from "./plan-dialog.js";
import { getMarks, savedLook } from "./saved-marks.js";
import { currentSettings, keepKnownChoice, titleOf, view } from "./view.js";

const planHere = () => ({
  degree: view.degree,
  majors: view.majors,
  settings: currentSettings(),
  look: savedLook(),
  marks: getMarks(),
});

const isEmpty = ({ degree, marks }) => !degree && !Object.keys(marks).length;

function writeAddress(plan) {
  const address = new URL(location.href);
  address.search = ""; // apps such as Instagram add their own tracking there
  address.hash = writePlan(plan);
  return address.href;
}

async function copyPlan() {
  const plan = planHere();
  if (isEmpty(plan)) {
    showPlanDialog({
      title: "Nothing to copy yet",
      lines: ["Choose your degree or mark a course first."],
    });
    return;
  }
  const link = writeAddress(plan);
  let isCopied = true;
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    isCopied = false; // some apps' own browsers don't allow it
  }
  showPlanDialog({
    title: isCopied ? "Link copied" : "Copy this link",
    link,
    lines: [
      ...(isCopied
        ? []
        : ["Your browser blocked copying, so select the link and copy it yourself."]),
      "Open it in another browser or on another device to see your plan there. Anyone with the link can see it.",
    ],
  });
}

const countCourses = (count) => `${count} marked ${count === 1 ? "course" : "courses"}`;

function describePlan({ degree, majors, marks }) {
  const chosen = degree
    ? // A major and its honours year have the same title.
      new Set([`${degree} ${degreeData.degrees[degree].title}`, ...majors.map(titleOf)])
    : ["no degree"];
  return `${[...chosen].join(", ")}, with ${countCourses(Object.keys(marks).length)}`;
}

// Leaves out what this page doesn't have, such as a course from another year's Handbook, and names it.
function keepKnownPlan(plan) {
  const { degree, majors } = keepKnownChoice(plan);
  const isKnown = (code) => Boolean(catalogue.courses[code]);
  const codes = Object.keys(plan.marks);
  const marks = Object.fromEntries(Object.entries(plan.marks).filter(([code]) => isKnown(code)));
  const leftOut = [
    ...(plan.degree && !degree ? [plan.degree] : []),
    ...plan.majors.filter((code) => !majors.includes(code)),
    ...codes.filter((code) => !isKnown(code)),
  ];
  return { plan: { ...plan, degree, majors, marks }, leftOut };
}

const PROBLEMS = {
  newer:
    "It was made by a different version of this page. Reload the page, then open the link again.",
  incomplete:
    "Part of it is missing, so nothing was changed. Copy the whole link and open it again.",
};

const MOST_NAMED = 10;

function describeLeftOut(codes) {
  const more = codes.length - MOST_NAMED;
  const named = codes.slice(0, MOST_NAMED).join(", ") + (more > 0 ? ` and ${more} more` : "");
  return `This page doesn’t have these from the link, so they were left out: ${named}.`;
}

// Opens the plan in the page's address, if there is one. `onOpen` puts a plan on the page.
function openLinkedPlan(onOpen) {
  const found = readPlan(location.hash);
  if (!found) return;
  // Otherwise a later reload would bring the old plan back over newer changes.
  history.replaceState(null, "", location.pathname + location.search);
  if (found.problem) {
    showPlanDialog({ title: "This link can’t be opened", lines: [PROBLEMS[found.problem]] });
    return;
  }

  const { plan, leftOut } = keepKnownPlan(found.plan);
  const notes = leftOut.length ? [describeLeftOut(leftOut)] : [];
  const here = planHere();
  if (isEmpty(plan)) {
    showPlanDialog({ title: "There is no plan in this link", lines: notes });
  } else if (isEmpty(here)) {
    onOpen(plan);
    if (notes.length) showPlanDialog({ title: "Your plan is here", lines: notes });
  } else if (writePlan(here) !== writePlan({ ...plan, look: plan.look ?? here.look })) {
    showPlanDialog({
      title: "Replace the plan in this browser?",
      lines: [
        `The link has: ${describePlan(plan)}.`,
        `This browser has: ${describePlan(here)}.`,
        "Replacing can’t be undone.",
        ...notes,
      ],
      answer: { name: "Replace it", action: () => onOpen(plan) },
      closeName: "Keep what’s here",
    });
  }
}

export function setUpPlanTransfer(onOpen) {
  setUpPlanDialog();
  setUpInfoBubble();
  byId("copy-plan").addEventListener("click", copyPlan);
  // Pasting a link where the page is already open changes the address without loading the page again.
  addEventListener("hashchange", () => openLinkedPlan(onOpen));
  openLinkedPlan(onOpen);
}
