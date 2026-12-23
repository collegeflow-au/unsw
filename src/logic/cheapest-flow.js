// Finds the cheapest way to send an amount along edges that each hold only so much. The minors use
// it to fill a list of requirements with courses, each course once, at the least extra study.

const ROUNDING = 1e-9; // a smaller saving is only rounding

// Each edge is { from, to, capacity, cost }. Gives { sent, flows }: how much got through, and how
// much each edge carries.
export function sendCheapest(edges, amount, { source, sink }) {
  const flows = edges.map(() => 0);
  const { stepsFrom, numberOf } = numberNodes(edges);
  const [start, end] = [numberOf(source), numberOf(sink)];
  let sent = 0;
  while (sent < amount) {
    const cameBy = findCheapestRoute(stepsFrom, flows, start);
    if (!cameBy[end]) break;
    for (let at = end; at !== start; at = cameBy[at].from)
      flows[cameBy[at].index] += cameBy[at].isBack ? -1 : 1;
    sent += 1;
  }
  return { sent, flows };
}

// Gives each node a number, since this runs thousands of times for a page of minors, and lists the
// ways out of each: forwards along an edge, or backwards to undo what it carries.
function numberNodes(edges) {
  const numbers = new Map();
  const stepsFrom = [];
  const numberOf = (name) => {
    if (!numbers.has(name)) {
      numbers.set(name, numbers.size);
      stepsFrom.push([]);
    }
    return numbers.get(name);
  };
  edges.forEach(({ from: fromName, to: toName, capacity, cost }, index) => {
    const [from, to] = [numberOf(fromName), numberOf(toName)];
    stepsFrom[from].push({ from, to, capacity, cost, index, isBack: false });
    stepsFrom[to].push({ from: to, to: from, capacity, cost: -cost, index, isBack: true });
  });
  return { stepsFrom, numberOf };
}

// Follows the ways out of a node again each time a cheaper route to it turns up, until none does.
// Gives, for each node, the step that led there.
function findCheapestRoute(stepsFrom, flows, start) {
  const costTo = stepsFrom.map(() => Infinity);
  const cameBy = stepsFrom.map(() => null);
  const isWaiting = stepsFrom.map(() => false);
  const waiting = [start];
  costTo[start] = 0;
  for (const node of waiting) {
    isWaiting[node] = false;
    for (const step of stepsFrom[node]) {
      const isOpen = step.isBack ? flows[step.index] > 0 : flows[step.index] < step.capacity;
      const total = costTo[node] + step.cost;
      if (!isOpen || costTo[step.to] <= total + ROUNDING) continue;
      costTo[step.to] = total;
      cameBy[step.to] = step;
      if (isWaiting[step.to]) continue;
      isWaiting[step.to] = true;
      waiting.push(step.to);
    }
  }
  return cameBy;
}
