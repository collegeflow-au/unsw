// Lets an ordinary mouse wheel, which only turns up and down, scroll a row sideways. The rows have no
// scrollbar to drag. Trackpads and tilting wheels already scroll them.
const LINE_HEIGHT = 32; // for mice that report scrolling in lines

// Listens for "wheel" on the row. A pinch on a trackpad arrives as Ctrl + wheel, and is left alone.
export function scrollWithWheel(event) {
  const row = event.currentTarget;
  const fits = row.scrollWidth <= row.clientWidth;
  const isSideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  if (event.ctrlKey || fits || isSideways) return;
  event.preventDefault();
  row.scrollLeft += event.deltaMode ? event.deltaY * LINE_HEIGHT : event.deltaY;
}
