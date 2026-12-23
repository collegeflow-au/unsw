// Works out the height of every stop. Each column keeps its order and its smallest gaps, while the
// stops are pulled level with the ones they are joined to, so that lines run straight.

const ROUNDS = { small: 320, big: 120 };
// How much more a line between passing stops pulls, so that a trunk stays straight.
const PULL = { bothPassing: 8, onePassing: 2, none: 1 };

function pullBetween(stop, other) {
  if (stop.isPassing && other.isPassing) return PULL.bothPassing;
  return stop.isPassing || other.isPassing ? PULL.onePassing : PULL.none;
}

// Stacks each column with its smallest gaps, centred on 0.
function stackColumns(columns) {
  for (const { stops } of columns) {
    let below = 0;
    for (const stop of stops) {
      below += stop.halfHeight + stop.margin;
      stop.y = below;
      below += stop.halfHeight + stop.margin;
    }
    for (const stop of stops) stop.y -= below / 2;
  }
}

// Moves one column as close as it can get to the wanted heights without changing its order or
// closing its gaps. Stops that would overlap merge into a block, which settles at its average.
function settleColumn(stops, wanted) {
  const offsets = [];
  const blocks = [];
  let offset = 0;
  stops.forEach((stop, index) => {
    if (index) {
      const above = stops[index - 1];
      offset += above.halfHeight + above.margin + stop.margin + stop.halfHeight;
    }
    offsets.push(offset);
    const { weight } = stop;
    blocks.push({ sum: (wanted.get(stop) - offset) * weight, weight, count: 1 });
    while (blocks.length > 1) {
      const lower = blocks[blocks.length - 1];
      const upper = blocks[blocks.length - 2];
      if (upper.sum / upper.weight <= lower.sum / lower.weight) break;
      blocks.pop();
      upper.sum += lower.sum;
      upper.weight += lower.weight;
      upper.count += lower.count;
    }
  });
  let index = 0;
  for (const { sum, weight, count } of blocks)
    for (let inBlock = 0; inBlock < count; inBlock++, index++)
      stops[index].y = sum / weight + offsets[index];
}

// The height a stop would like: the average of the stops it is joined to, drawn slightly towards the
// middle so the chart doesn't drift apart.
function wantedHeight(stop, sides, inwards) {
  let sum = 0;
  let weight = 0;
  for (const side of sides)
    for (const other of stop[side]) {
      const pull = pullBetween(stop, other);
      sum += other.y * pull;
      weight += pull;
    }
  if (weight) return (sum / weight) * inwards;
  return stop.hasArrows ? stop.y * 0.9 : 0;
}

// Sets stop.y, the middle of each stop, with the highest box edge at `top`.
export function settleHeights(columns, size, top) {
  stackColumns(columns);
  const rounds = ROUNDS[size];
  for (let round = 0; round < rounds; round++) {
    const goesRight = round % 2 === 0;
    const isEarly = round <= rounds * 0.2;
    const inwards = round < rounds * 0.6 ? 0.97 : 0.997;
    const oneSide = goesRight ? ["left"] : ["right"];
    const sides = isEarly ? oneSide : ["left", "right"];
    for (const { stops } of goesRight ? columns : [...columns].reverse())
      settleColumn(stops, new Map(stops.map((stop) => [stop, wantedHeight(stop, sides, inwards)])));
  }
  const all = columns.flatMap((column) => column.stops);
  const highest = all.length ? Math.min(...all.map((stop) => stop.y - stop.halfHeight)) : 0;
  for (const stop of all) stop.y += top - highest;
}
