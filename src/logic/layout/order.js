// Chooses the order of the stops in each column so that few lines cross. It starts from several
// orders, sweeps across the columns moving each stop towards the ones it is joined to, and keeps
// the best order seen. The shuffles always come out the same, so the chart is the same every time.

const TRIES = { small: 24, big: 2 };
const SWEEPS = { small: 26, big: 14 };
// The first sweeps move too much to be worth measuring.
const SWEEPS_BEFORE_MEASURING = 7;
const SWEEPS_BEFORE_SWAPPING = { small: 7, big: 12 };
const MOST_SWAP_ROUNDS = 8;

function createRandom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function shuffle(stops, random) {
  for (let last = stops.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [stops[last], stops[other]] = [stops[other], stops[last]];
  }
}

const notePlaces = (stops) => stops.forEach((stop, place) => (stop.place = place));

// Crossings between two neighbouring columns. Going down the left column, a line crosses every
// earlier line that ends below it. `tally` is a Fenwick tree, which keeps that count quick.
function countCrossingsBetween(leftStops, rightStops) {
  const ends = leftStops.flatMap((stop) =>
    stop.right.map((other) => other.place).sort((a, b) => a - b),
  );
  const tally = new Array(rightStops.length + 2).fill(0);
  let crossings = 0;
  ends.forEach((end, soFar) => {
    let atOrAbove = 0;
    for (let at = end + 1; at > 0; at -= at & -at) atOrAbove += tally[at];
    crossings += soFar - atOrAbove;
    for (let at = end + 1; at <= rightStops.length + 1; at += at & -at) tally[at]++;
  });
  return crossings;
}

function countCrossings(order) {
  let crossings = 0;
  for (let index = 1; index < order.length; index++)
    crossings += countCrossingsBetween(order[index - 1], order[index]);
  return crossings;
}

// Sorts each column by the average place of the stops joined to it on one side.
function sweepAcross(order, goesRight) {
  const side = goesRight ? "left" : "right";
  const columns = goesRight ? order : [...order].reverse();
  for (const stops of columns) {
    const pull = new Map();
    stops.forEach((stop, place) => {
      const joined = stop[side];
      const total = joined.reduce(
        (sum, other) => sum + other.place / (order[other.column].length || 1),
        0,
      );
      pull.set(stop, joined.length ? (total / joined.length) * stops.length : place);
    });
    stops.sort((a, b) => pull.get(a) - pull.get(b));
    notePlaces(stops);
  }
}

// Above zero when swapping two neighbours, `upper` and `lower`, would remove crossings.
function gainFromSwap(upper, lower) {
  let gain = 0;
  for (const side of ["left", "right"])
    for (const a of upper[side]) for (const b of lower[side]) gain += Math.sign(a.place - b.place);
  return gain;
}

function swapNeighbours(order) {
  let hasChanged = true;
  for (let round = 0; hasChanged && round < MOST_SWAP_ROUNDS; round++) {
    hasChanged = false;
    for (const stops of order)
      for (let place = 1; place < stops.length; place++) {
        const upper = stops[place - 1];
        const lower = stops[place];
        if (gainFromSwap(upper, lower) <= 0) continue;
        stops[place - 1] = lower;
        stops[place] = upper;
        lower.place = place - 1;
        upper.place = place;
        hasChanged = true;
      }
  }
}

// The best order found, as one list of stops for each column. `size` is "small" or "big": a big
// chart gets fewer tries, so that it still draws in a few seconds.
export function findBestOrder(columns, size) {
  const random = createRandom(7);
  let best = null;
  let fewest = Infinity;
  for (let attempt = 0; attempt < TRIES[size]; attempt++) {
    const order = columns.map((column) => [...column.stops]);
    if (attempt) order.forEach((stops) => shuffle(stops, random));
    order.forEach(notePlaces);
    for (let sweep = 0; sweep < SWEEPS[size]; sweep++) {
      sweepAcross(order, sweep % 2 === 0);
      if (sweep < SWEEPS_BEFORE_MEASURING) continue;
      if (sweep >= SWEEPS_BEFORE_SWAPPING[size]) swapNeighbours(order);
      const crossings = countCrossings(order);
      if (crossings < fewest) {
        fewest = crossings;
        best = order.map((stops) => [...stops]);
      }
    }
  }
  return best;
}
