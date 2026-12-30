import { describe, expect, it } from "vitest";
import { daysSpec } from "./specs.js";

const colors = new Proxy({}, { get: () => "#000" });
const segments = (r) =>
  Object.fromEntries(daysSpec([r], colors).data.values.map((v) => [v.segment, Number(v.value.toFixed(3))]));

describe("days chart (#16)", () => {
  it("in whole-day mode, shows the round-up separately instead of adding it to driving", () => {
    // 0.9 days of driving + a 1.417-day restart, rounded up to 3 days.
    const r = { label: "A", nickname: "", driveDutyDays: 0.9, restartDays: 1.4167, hosDays: 3, daysUsed: 3 };
    expect(segments(r)).toEqual({
      "Driving & duty": 0.9,
      "34-hr restart": 1.417,
      "Rest of the last day": 0.683,
      "Waiting on appointment": 0,
    });
  });

  it("fractional mode has nothing to round", () => {
    const r = { label: "A", nickname: "", driveDutyDays: 1.2, restartDays: 0, hosDays: 1.2, daysUsed: 2 };
    expect(segments(r)).toEqual({
      "Driving & duty": 1.2,
      "34-hr restart": 0,
      "Rest of the last day": 0,
      "Waiting on appointment": 0.8,
    });
  });
});
