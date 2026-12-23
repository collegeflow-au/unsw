// Small helpers for working with the page.

export const byId = (id) => document.getElementById(id);

// Makes text from the data safe to put inside HTML.
export const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

// Adds or takes off a class on every element in a list.
export function toggleClass(elements, name, isOn) {
  for (const element of elements) element.classList.toggle(name, isOn);
}
