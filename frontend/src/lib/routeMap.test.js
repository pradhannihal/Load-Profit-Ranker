import { describe, expect, it } from "vitest";
import { arcBetween, fitView, placeLabels, pointOn, project, toScreen } from "./routeMap.js";

const RICHMOND = project([-77.46, 37.55]);
const DALLAS = project([-96.8, 32.78]);

describe("route map math", () => {
  it("puts east on the right and south at the bottom", () => {
    expect(RICHMOND[0]).toBeGreaterThan(DALLAS[0]);
    expect(RICHMOND[1]).toBeLessThan(DALLAS[1]);
  });

  it("curves north in both directions, and starts and ends at the towns", () => {
    for (const [a, b] of [[RICHMOND, DALLAS], [DALLAS, RICHMOND]]) {
      const arc = arcBetween(a, b);
      expect(pointOn(arc, 0)).toEqual(a);
      expect(pointOn(arc, 1)).toEqual(b);
      expect(pointOn(arc, 0.5)[1]).toBeLessThan((a[1] + b[1]) / 2);
    }
  });

  it("fits every stop inside the padding", () => {
    const view = fitView([RICHMOND, DALLAS], [375, 300], [44, 56, 66, 56]);
    for (const p of [RICHMOND, DALLAS]) {
      const [x, y] = toScreen(view, p);
      expect(x).toBeGreaterThanOrEqual(55.9);
      expect(x).toBeLessThanOrEqual(319.1);
      expect(y).toBeGreaterThanOrEqual(43.9);
      expect(y).toBeLessThanOrEqual(234.1);
    }
  });

  it("still works when pickup and drop-off are the same town", () => {
    const { k, x, y } = fitView([DALLAS, DALLAS], [375, 300], [44, 56, 66, 56]);
    expect([k, x, y].every(Number.isFinite)).toBe(true);
  });
});

describe("placeLabels", () => {
  const area = [0, 0, 300, 200];

  it("names every stop, and skips towns that would cover one", () => {
    const stops = [{ name: "Dallas, TX", at: [100, 100], gap: 27 }];
    const towns = [{ name: "Fort Worth", at: [96, 102] }, { name: "Houston", at: [150, 170] }];
    const placed = placeLabels({ stops, towns, line: [], area, maxTowns: 5 });
    expect(placed.stops[0].label).toEqual([127, 105]);
    expect(placed.towns.map((t) => t.name)).toEqual(["Houston"]);
  });

  it("moves a label to the left when the right side is off the map", () => {
    const stops = [{ name: "Newark, NJ", at: [280, 100], gap: 13 }];
    const [x] = placeLabels({ stops, towns: [], line: [], area, maxTowns: 0 }).stops[0].label;
    expect(x).toBeLessThan(280);
  });
});
