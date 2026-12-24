// The light and dark looks. The page follows the visitor's device until they choose one here.
import { byId } from "./dom.js";
import { saveLook, savedLook } from "./saved-marks.js";

const deviceLook = matchMedia("(prefers-color-scheme: dark)");

const currentLook = () => savedLook() ?? (deviceLook.matches ? "dark" : "light");

// Every colour in tokens.css follows color-scheme, so nothing has to be drawn again.
function applyLook() {
  const look = currentLook();
  document.documentElement.style.colorScheme = look;
  byId("dark-mode").setAttribute("aria-pressed", look === "dark");
}

// "light" or "dark".
export function chooseLook(look) {
  saveLook(look);
  applyLook();
}

export const switchLook = () => chooseLook(currentLook() === "dark" ? "light" : "dark");

export function setUpLook() {
  deviceLook.addEventListener("change", applyLook);
  applyLook();
}
