// The buttons under the chart that stay on or off.
import { byId } from "./dom.js";
import { currentRequirements, view } from "./view.js";

export function renderSwitches() {
  byId("show-connected").setAttribute("aria-pressed", view.showsConnected);
  byId("show-honours").setAttribute("aria-pressed", view.showsHonours);
  // Only some degrees have an honours year. A chain can lead to honours courses in any subject.
  byId("show-honours").hidden = !view.chain && !currentRequirements().honours.length;
  byId("show-planned").setAttribute("aria-pressed", view.showsPlanned);
  byId("show-alternatives").setAttribute("aria-pressed", view.showsAllAlternatives);
}
