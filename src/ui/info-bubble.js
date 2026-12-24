// The bubble that the "i" beside "Copy my plan" opens, which says how the link works.
import { byId } from "./dom.js";

// The bubble is above the row of buttons, not in it: on a phone the row scrolls sideways, and would
// cut it off. So its place over the "i" is worked out here.
function placeBubble() {
  const bubble = byId("plan-info");
  if (bubble.hidden) return;
  bubble.style.left = "0px";
  const foot = bubble.parentElement.getBoundingClientRect();
  const home = bubble.getBoundingClientRect();
  const margin = home.left - foot.left;
  const { right } = byId("show-plan-info").getBoundingClientRect();
  const furthest = foot.width - home.width - 2 * margin;
  bubble.style.left = `${Math.max(0, Math.min(right - home.right, furthest))}px`;
}

function toggleBubble(isOpen) {
  byId("plan-info").hidden = !isOpen;
  byId("show-plan-info").setAttribute("aria-expanded", isOpen);
  placeBubble();
}

export function setUpInfoBubble() {
  const button = byId("show-plan-info");
  const isOpen = () => !byId("plan-info").hidden;
  button.addEventListener("click", () => toggleBubble(!isOpen()));
  // A click anywhere else closes it, and so does Escape.
  addEventListener("pointerdown", ({ target }) => {
    if (isOpen() && !target.closest("#plan-info, #show-plan-info")) toggleBubble(false);
  });
  addEventListener("keydown", ({ key }) => {
    if (key === "Escape" && isOpen()) toggleBubble(false);
  });
  byId("chart-controls").addEventListener("scroll", placeBubble);
  addEventListener("resize", placeBubble);
}
