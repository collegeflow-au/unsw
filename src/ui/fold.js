// Parts of the side panel that unfold when clicked. The panel is written anew after every change, so
// this remembers which ones the visitor has opened or closed.

const openFolds = new Map(); // { name => whether it is open }

// Connected to the panel's "toggle" events in main.js.
export function rememberFold({ target }) {
  if (target.dataset.fold) openFolds.set(target.dataset.fold, target.open);
}

// The attributes for a <details> of this name.
export function writeFoldAttributes(name, startsOpen = false) {
  const isOpen = openFolds.get(name) ?? startsOpen;
  return `data-fold="${name}"${isOpen ? " open" : ""}`;
}
