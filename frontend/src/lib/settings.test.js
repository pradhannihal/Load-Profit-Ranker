import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./defaults.js";
import { isEstimate, mergeSettings, usesEstimates } from "./settings.js";

describe("mergeSettings", () => {
  it("fills in anything missing from saved or restored settings", () => {
    const merged = mergeSettings({ mpg: "7", fixedCosts: { insurance: "1500" }, advanced: { bufferHours: "3" } });
    expect(merged.mpg).toBe("7");
    expect(merged.tiresCpm).toBe(DEFAULT_SETTINGS.tiresCpm);
    expect(merged.fixedCosts).toEqual({ ...DEFAULT_SETTINGS.fixedCosts, insurance: "1500" });
    expect(merged.advanced).toEqual({ ...DEFAULT_SETTINGS.advanced, bufferHours: "3" });
  });

  it("treats nothing saved as the defaults", () => {
    expect(mergeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  });
});

describe("estimates", () => {
  it("flags a value that still equals its placeholder", () => {
    expect(isEstimate(DEFAULT_SETTINGS, "mpg")).toBe(true);
    expect(isEstimate(DEFAULT_SETTINGS, "advanced.avgSpeedMph")).toBe(true);
    expect(isEstimate(mergeSettings({ mpg: "7" }), "mpg")).toBe(false);
  });

  it("usesEstimates is true until every placeholder is replaced", () => {
    expect(usesEstimates(DEFAULT_SETTINGS)).toBe(true);
    const real = mergeSettings({
      mpg: "7",
      maintenanceCpm: "0.2",
      tiresCpm: "0.04",
      advanced: { avgSpeedMph: "52", bufferHours: "1.5", workingDaysPerMonth: "24" },
    });
    expect(usesEstimates(real)).toBe(false);
  });
});
