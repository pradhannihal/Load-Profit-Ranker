import { describe, expect, it } from "vitest";
import { pathLengths, positionAt } from "./roadPath.js";

describe("truck position along the road", () => {
  const path = [[35, -80], [36, -80], [36, -79]]; // north, then east
  const lengths = pathLengths(path);

  it("starts and ends at the ends", () => {
    expect(positionAt(path, lengths, 0).at).toEqual([35, -80]);
    expect(positionAt(path, lengths, 1).at).toEqual([36, -79]);
  });

  it("points the way it's driving", () => {
    expect(positionAt(path, lengths, 0.1).angle).toBeCloseTo(-90); // up
    expect(positionAt(path, lengths, 0.9).angle).toBeCloseTo(0); // right
  });

  it("copes with a route that doesn't go anywhere", () => {
    const same = [[35, -80], [35, -80]];
    expect(positionAt(same, pathLengths(same), 0.5).at).toEqual([35, -80]);
  });
});
