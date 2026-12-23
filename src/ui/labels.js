// The HTML inside the boxes Mermaid draws. It sits inside a double-quoted Mermaid label, so its
// own quotes are single.
import { LONGEST_SINGLE_COLUMN } from "../logic/contents.js";
import { escapeTitle } from "../logic/mermaid-source.js";
import { describeBox } from "./minor-box.js";
import { catalogue } from "./page-data.js";
import { currentRequirements } from "./view.js";

const labelTag = ({ kind, text }) =>
  `<br><em class='course-card__tag course-card__tag--${kind}'>${escapeTitle(text)}</em>`;

export function labelCourse(code) {
  const choice = currentRequirements().choiceBoxes.get(code);
  if (choice) {
    const { lines, options } = describeBox(choice);
    return labelList({
      title: lines.map(escapeTitle).join("<br>"),
      options,
      hasTwoColumns: options.length > LONGEST_SINGLE_COLUMN,
    });
  }
  const title = escapeTitle(catalogue.courses[code]?.title ?? "");
  const tags = currentRequirements().tags.get(code) ?? [];
  return `<div class='course-card'><i class='course-card__icon'></i><b class='course-card__code'>${code}</b>${title}${tags.map(labelTag).join("")}</div>`;
}

export function labelList({ title, options, hasTwoColumns }) {
  const kind = hasTwoColumns ? " list-box--two-columns" : "";
  const items = options.map((option) => {
    const text = option.replace(
      /[A-Z]{4}\d{4}/g,
      (code) => `<u class='list-box__course' data-course='${code}'>${code}</u>`,
    );
    return `<span class='list-box__option'>${text}</span>`;
  });
  return `<div class='list-box${kind}'><em class='list-box__title'>${title}</em>${items.join("")}</div>`;
}
