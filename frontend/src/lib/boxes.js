// The trailer drawing: 30 boxes stand for a load's pay, split between its costs and what's left.
export const BOX_COUNT = 30;
export const PARTS = ["fuelCost", "perMileCost", "tolls", "fixedCost", "keep"];

/**
 * Returns { parts, short }: parts[i] is what box i pays for, and short is how many boxes
 * at the end the load's pay doesn't cover (only when it loses money).
 */
export function splitBoxes({ lines, netProfit }) {
  const amounts = PARTS.map((p) => (p === "keep" ? Math.max(netProfit, 0) : lines[p]));
  const total = amounts.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return { parts: [], short: 0 };

  // Round down (but at least one box for anything above $0), then give the leftover boxes to the
  // largest remainders. If small parts used up too many, the biggest part gives some back.
  const exact = amounts.map((a) => (a / total) * BOX_COUNT);
  const counts = exact.map((x) => (x > 0 ? Math.max(1, Math.floor(x)) : 0));
  const left = BOX_COUNT - counts.reduce((a, b) => a + b, 0);
  exact
    .map((x, i) => [x - counts[i], i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, Math.max(left, 0))
    .forEach(([, i]) => (counts[i] += 1));
  if (left < 0) counts[counts.indexOf(Math.max(...counts))] += left;

  const short = netProfit < 0 ? Math.max(1, Math.round((-netProfit / total) * BOX_COUNT)) : 0;
  return { parts: counts.flatMap((n, i) => Array(n).fill(PARTS[i])), short };
}
