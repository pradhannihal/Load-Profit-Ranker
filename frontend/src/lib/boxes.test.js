import { describe, expect, it } from "vitest";
import { BOX_COUNT, splitBoxes } from "./boxes.js";

const load = (fuelCost, perMileCost, tolls, fixedCost, grossRevenue) => ({
  lines: { grossRevenue, fuelCost, perMileCost, tolls, fixedCost },
  netProfit: grossRevenue - fuelCost - perMileCost - tolls - fixedCost,
});
const count = (r) => splitBoxes(r).parts.reduce((n, p) => ({ ...n, [p]: (n[p] ?? 0) + 1 }), {});

describe("splitBoxes", () => {
  it("gives each part its share of the pay", () => {
    expect(count(load(250, 125, 0, 125, 1000))).toEqual({ fuelCost: 10, perMileCost: 5, fixedCost: 5, keep: 20 });
  });

  it("always fills the trailer, however the shares round", () => {
    for (const pay of [901, 1650, 2400, 3333]) {
      expect(splitBoxes(load(392.62, 106, 45, 113.43, pay)).parts).toHaveLength(BOX_COUNT);
    }
  });

  it("marks the part the pay doesn't cover when the load loses money", () => {
    const { parts, short } = splitBoxes(load(600, 200, 0, 200, 800));
    expect(parts).not.toContain("keep");
    expect(short).toBe(8); // $200 of the $1,000 in costs
  });

  it("shows at least one uncovered box for a tiny loss", () => {
    expect(splitBoxes(load(600, 200, 0, 200, 999)).short).toBe(1);
  });
});
