import { describe, expect, it } from "vitest";
import { BOX_COUNT, splitBoxes } from "./boxes.js";

const load = (fuelCost, perMileCost, tolls, fixedCost, grossRevenue) => ({
  lines: { grossRevenue, fuelCost, perMileCost, tolls, fixedCost },
  netProfit: grossRevenue - fuelCost - perMileCost - tolls - fixedCost,
});
const count = (r) => splitBoxes(r).parts.reduce((n, p) => ({ ...n, [p]: (n[p] ?? 0) + 1 }), {});

describe("splitBoxes", () => {
  it("gives each part its share of the pay", () => {
    expect(count(load(200, 100, 0, 200, 1000))).toEqual({ fuelCost: 6, perMileCost: 3, fixedCost: 6, keep: 15 });
  });

  it("always fills the trailer, however the shares round", () => {
    for (const pay of [901, 1650, 2400, 3333]) {
      expect(splitBoxes(load(392.62, 106, 45, 113.43, pay)).parts).toHaveLength(BOX_COUNT);
    }
  });

  it("gives a tiny cost one box and still fills the trailer", () => {
    const boxes = count(load(5, 5, 5, 5, 3000));
    expect(boxes).toEqual({ fuelCost: 1, perMileCost: 1, tolls: 1, fixedCost: 1, keep: 26 });
  });

  it("marks the part the pay doesn't cover when the load loses money", () => {
    const { parts, short } = splitBoxes(load(600, 200, 0, 200, 800));
    expect(parts).not.toContain("keep");
    expect(short).toBe(6); // $200 of the $1,000 in costs
  });

  it("shows at least one uncovered box for a tiny loss", () => {
    expect(splitBoxes(load(600, 200, 0, 200, 999)).short).toBe(1);
  });
});
