// The box that opens over the page about a plan's link: what the link is for, or a question before a
// plan is replaced.
import { byId } from "./dom.js";

let onAnswer = () => {}; // what to do when the main button is clicked

function writeLines(lines) {
  const paragraphs = lines.map((text) => {
    const paragraph = document.createElement("p");
    paragraph.textContent = text; // the words may come from a link that anyone could have written
    return paragraph;
  });
  byId("plan-dialog-text").replaceChildren(...paragraphs);
}

// `link` shows in a box of its own. `answer` is the main button, { name, action }, for a question.
export function showPlanDialog({ title, lines, link = "", answer = null, closeName = "Close" }) {
  byId("plan-dialog-title").textContent = title;
  writeLines(lines);
  byId("plan-link").value = link;
  byId("plan-link").hidden = !link;
  byId("plan-dialog-answer").textContent = answer?.name ?? "";
  byId("plan-dialog-answer").hidden = !answer;
  byId("plan-dialog-close").textContent = closeName;
  onAnswer = answer?.action ?? (() => {});
  if (!byId("plan-dialog").open) byId("plan-dialog").showModal();
  // So that pressing Enter by habit changes nothing.
  byId("plan-dialog-close").focus();
}

export function setUpPlanDialog() {
  byId("plan-dialog-close").addEventListener("click", () => byId("plan-dialog").close());
  byId("plan-dialog-answer").addEventListener("click", () => {
    byId("plan-dialog").close();
    onAnswer();
  });
  byId("plan-link").addEventListener("focus", () => byId("plan-link").select());
}
