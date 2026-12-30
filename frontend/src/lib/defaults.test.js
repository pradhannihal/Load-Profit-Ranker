// The frontend keeps its own copies of the backend defaults (review #34, option A).
// These tests fail when a copy no longer matches backend/core, so the two can't drift silently.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";
import { DEFAULT_DOCK_WAIT, DEFAULT_SETTINGS, ESTIMATES, FALLBACK_REGIONS, MAX_LOADS } from "./defaults.js";

// Vitest runs from frontend/.
const backend = (file) => readFileSync(join(process.cwd(), "..", "backend", "core", file), "utf8");

/** Values of `name: type = value` lines in config.py. */
const config = Object.fromEntries(
  [...backend("config.py").matchAll(/^\s+(\w+): (?:float|str) = "?([^"\s]+)"?/gm)].map(([, k, v]) => [k, v]),
);
const same = (frontend, backendValue) => expect(Number(frontend)).toBe(Number(backendValue));

describe("frontend defaults match backend/core/config.py", () => {
  it.each([
    ["mpg", "default_mpg"],
    ["maintenanceCpm", "default_maintenance_cpm"],
    ["tiresCpm", "default_tires_cpm"],
    ["otherCpm", "default_other_cpm"],
  ])("%s", (key, name) => same(DEFAULT_SETTINGS[key], config[name]));

  it.each([
    ["avgSpeedMph", "avg_speed_mph"],
    ["bufferHours", "buffer_hours"],
    ["workingDaysPerMonth", "working_days_per_month"],
    ["maxCycleHours", "max_cycle_hours"],
  ])("advanced.%s", (key, name) => same(DEFAULT_SETTINGS.advanced[key], config[name]));

  it("fuel region", () => expect(DEFAULT_SETTINGS.fuelRegion).toBe(config.default_fuel_region));
  it("dock wait", () => same(DEFAULT_DOCK_WAIT, config.default_dock_wait_hours));

  it("Your share is the one deliberate difference: blank and required here", () => {
    expect(DEFAULT_SETTINGS.payoutPercent).toBe("");
  });

  it("estimate badges are on the default values", () => {
    for (const [path, value] of Object.entries(ESTIMATES)) {
      const key = path.replace("advanced.", "");
      const current = path.startsWith("advanced.") ? DEFAULT_SETTINGS.advanced[key] : DEFAULT_SETTINGS[key];
      expect(value, path).toBe(current);
    }
  });
});

describe("other copies", () => {
  it("MAX_LOADS matches validation.py", () => {
    same(MAX_LOADS, backend("validation.py").match(/^MAX_LOADS = (\d+)/m)[1]);
  });

  it("fallback regions match regions.py", () => {
    const regions = backend("regions.py");
    for (const { code, name } of FALLBACK_REGIONS) expect(regions).toContain(`"${code}": "${name}"`);
  });
});
