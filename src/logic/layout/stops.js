// The layout works on "stops": one for each box, and one for each column a long arrow passes
// through, so that arrows get room between the boxes. Arrows of one kind from the same course share
// their stops, which is what makes them travel as one trunk.

// `margin` is the space kept above and below. `weight` is how firmly a stop holds its height when
// the columns settle (see heights.js).
const COURSE = { margin: 20, weight: 1 };
const LIST = { margin: 18, weight: 2 };
const PASSING = { margin: 9, weight: 6 };
const WEIGHT_WITHOUT_ARROWS = 0.01;

const createStop = (id, column, details) => ({
  id,
  column,
  halfWidth: 0,
  halfHeight: 0,
  isPassing: false,
  hasArrows: true,
  left: [], // the stops its lines come from
  right: [], // and go to
  ...details,
});

function createBoxStop(id, column, { isCourse, halfWidth, halfHeight }, hasArrows) {
  const { margin, weight } = isCourse ? COURSE : LIST;
  return createStop(id, column, {
    halfWidth,
    halfHeight,
    margin,
    weight: hasArrows ? weight : WEIGHT_WITHOUT_ARROWS,
    hasArrows,
  });
}

// Puts the stops in the columns, as column.stops, and joins them up. Gives back the stop of each
// box, and the stops each arrow passes on its way.
export function addStops(columns, { boxes, arrows, showsAlternatives }) {
  const drawnArrows = arrows.filter(({ kind }) => showsAlternatives || kind !== "alternative");
  const withArrows = new Set(drawnArrows.flatMap(({ from, to }) => [from, to]));

  const stopOf = new Map();
  columns.forEach((column, index) => {
    column.stops = column.ids.map((id) =>
      createBoxStop(id, index, boxes.get(id), withArrows.has(id)),
    );
    for (const stop of column.stops) stopOf.set(stop.id, stop);
  });

  const passing = new Map();
  function passThrough(column, { from, kind }) {
    const id = `${from} ${kind} ${column}`;
    if (!passing.has(id)) {
      passing.set(id, createStop(id, column, { ...PASSING, isPassing: true }));
      columns[column].stops.push(passing.get(id));
    }
    return passing.get(id);
  }

  const joined = new Set();
  function join(from, to, kind) {
    const key = `${from.id}|${to.id}|${kind}`;
    if (joined.has(key)) return;
    joined.add(key);
    from.right.push(to);
    to.left.push(from);
  }

  const passedBy = new Map();
  for (const arrow of drawnArrows) {
    const from = stopOf.get(arrow.from);
    const to = stopOf.get(arrow.to);
    if (to.column <= from.column) continue;
    const between = [];
    for (let column = from.column + 1; column < to.column; column++)
      between.push(passThrough(column, arrow));
    passedBy.set(arrow, between);
    [...between, to].reduce((previous, stop) => {
      join(previous, stop, arrow.kind);
      return stop;
    }, from);
  }
  return { stopOf, passedBy };
}
