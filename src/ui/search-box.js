// A search box with a list of choices under it. The degree, the majors and "Find a course" use it.

// `writeResults` gives the HTML for what was typed: buttons that hold a data-choice, or a message.
// `onChoose` gets the choice. `opensEmpty` shows the whole list before anything is typed. `onOpen`
// runs each time the list is written.
export function setUpSearchBox({
  input,
  results,
  writeResults,
  onChoose,
  opensEmpty = false,
  onOpen = () => {},
}) {
  const close = () => (results.innerHTML = "");
  const open = () => {
    const query = input.value.trim().toLowerCase();
    if (!query && !opensEmpty) {
      close();
      return;
    }
    results.innerHTML = writeResults(query);
    onOpen();
  };
  const buttons = () => [...results.querySelectorAll("button")];

  // The arrow keys go down into the list, and back up to the box.
  function step(by) {
    const stops = [input, ...buttons()];
    const next = stops[stops.indexOf(document.activeElement) + by];
    next?.focus();
  }

  input.addEventListener("input", open);
  if (opensEmpty) for (const event of ["focus", "click"]) input.addEventListener(event, open);
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !input.value.trim()) return;
    // Otherwise the same key press would also click whatever the choice puts in focus.
    event.preventDefault();
    buttons()[0]?.click();
  });

  const box = input.parentElement;
  box.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    step(event.key === "ArrowDown" ? 1 : -1);
  });
  box.addEventListener("focusout", (event) => {
    if (!box.contains(event.relatedTarget)) close();
  });
  // Keeps the box in focus, because Safari doesn't move focus to a pressed button and the list
  // would close before the click arrives.
  results.addEventListener("mousedown", (event) => {
    if (event.target.closest("button")) event.preventDefault();
  });
  results.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    close();
    input.value = "";
    onChoose(button.dataset.choice);
  });
}
