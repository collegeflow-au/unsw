// Remembering the boxes a visitor dragged. A move is [across, down]: how far a box is from the place
// the layout gave it, so it still makes sense if the layout changes a little.

// A name for each box that stays the same from one drawing to the next. A course has its code. A
// list box only has a number, which can change with the course data, so it goes by its words.
export function nameBoxes({ courses, lists }) {
  const names = new Map(courses.map((code) => [code, code]));
  const uses = new Map();
  for (const { id, title, options } of lists) {
    const words = `${title} ${options.join(", ")}`;
    const count = (uses.get(words) ?? 0) + 1;
    uses.set(words, count);
    names.set(id, count === 1 ? words : `${words} (${count})`);
  }
  return names;
}

// The moves of the boxes that aren't where the layout put them, by name.
export function measureMoves(boxes) {
  const moves = {};
  for (const { name, home, x, y } of boxes.values()) {
    const move = [Math.round(x - home.x), Math.round(y - home.y)];
    if (move[0] || move[1]) moves[name] = move;
  }
  return moves;
}
