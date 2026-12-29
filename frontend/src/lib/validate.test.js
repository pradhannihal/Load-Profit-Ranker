import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./defaults.js";
import { validateSettings } from "./validate.js";

// Settings Dad has filled in: everything valid.
const filled = (overrides = {}) => ({
  ...DEFAULT_SETTINGS,
  payoutPercent: "93",
  ...overrides,
  fixedCosts: { ...DEFAULT_SETTINGS.fixedCosts, truckPayment: "2000", ...overrides.fixedCosts },
  advanced: { ...DEFAULT_SETTINGS.advanced, ...overrides.advanced },
});

describe("validateSettings", () => {
  it("accepts filled-in settings", () => {
    expect(validateSettings(filled())).toEqual({});
  });

  it("flags a fixed cost that isn't a clean number instead of counting it as $0 (#2)", () => {
    const errors = validateSettings(filled({ fixedCosts: { insurance: "1500/mo" } }));
    expect(errors["truckSettings.fixedCosts.insurance"]).toBe("Insurance must be a number.");
  });

  it("flags a negative fixed cost (#2)", () => {
    const errors = validateSettings(filled({ fixedCosts: { insurance: "-500" } }));
    expect(errors["truckSettings.fixedCosts.insurance"]).toBe("Insurance can't be negative.");
  });

  it("treats a blank fixed cost as $0", () => {
    expect(validateSettings(filled({ fixedCosts: { insurance: "" } }))).toEqual({});
  });

  it.each([
    ["mpg", "MPG"],
    ["maintenanceCpm", "Maintenance"],
    ["tiresCpm", "Tires"],
    ["payoutPercent", "Your share"],
  ])("requires %s instead of quietly using the server default (#4)", (key, label) => {
    const errors = validateSettings(filled({ [key]: "  " }));
    expect(errors[`truckSettings.${key}`]).toBe(`Enter ${label}.`);
  });

  it.each([
    ["avgSpeedMph", "Average speed"],
    ["bufferHours", "Buffer per load"],
    ["workingDaysPerMonth", "Days worked per month"],
  ])("requires advanced.%s (#4)", (key, label) => {
    const errors = validateSettings(filled({ advanced: { [key]: "" } }));
    expect(errors[`truckSettings.advanced.${key}`]).toBe(`Enter ${label}.`);
  });

  it("flags junk and negative numbers in any field", () => {
    const errors = validateSettings(filled({ mpg: "six", otherCpm: "-0.1", targetProfitPerDay: "lots" }));
    expect(errors).toEqual({
      "truckSettings.mpg": "MPG must be a number.",
      "truckSettings.otherCpm": "Other ($/mi) can't be negative.",
      "truckSettings.targetProfitPerDay": "Lowest profit per day must be a number.",
    });
  });

  it("lets the optional fields be blank", () => {
    expect(validateSettings(filled({ otherCpm: "", targetProfitPerDay: "" }))).toEqual({});
  });

  it("accepts $ and commas", () => {
    expect(validateSettings(filled({ targetProfitPerDay: "$1,000", fixedCosts: { insurance: "$1,500" } }))).toEqual(
      {},
    );
  });
});

describe("Your share", () => {
  it("starts blank so Dad has to enter it", () => {
    expect(DEFAULT_SETTINGS.payoutPercent).toBe("");
  });
});
