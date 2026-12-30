import { describe, expect, it } from "vitest";
import { findCity, suggestCities, toCity } from "./cities.js";

// Biggest first, like the real file.
const CITIES = [
  ["Philadelphia", "PA", -75.16, 39.95],
  ["St. Louis", "MO", -90.2, 38.63],
  ["Fort Worth", "TX", -97.32, 32.73],
  ["Richmond", "VA", -77.46, 37.55],
  ["Richmond", "CA", -122.35, 37.94],
].map(toCity);
const found = (text) => findCity(CITIES, text)?.name ?? null;

describe("findCity", () => {
  it("reads a town however it's typed", () => {
    for (const text of ["Richmond, CA", "richmond ca", " RICHMOND,CA "]) expect(found(text)).toBe("Richmond, CA");
    for (const text of ["Saint Louis, MO", "st louis mo", "St. Louis"]) expect(found(text)).toBe("St. Louis, MO");
    expect(found("ft worth tx")).toBe("Fort Worth, TX");
  });

  it("without a state, picks the biggest town with that name", () => {
    expect(found("Richmond")).toBe("Richmond, VA");
  });

  it("doesn't guess: a wrong state or unknown town is null", () => {
    expect(found("Richmond, TX")).toBeNull();
    expect(found("Nowhere")).toBeNull();
    expect(found("")).toBeNull();
    expect(found(undefined)).toBeNull(); // loads saved before city boxes existed
  });
});

describe("suggestCities", () => {
  it("offers matches from the second letter on", () => {
    expect(suggestCities(CITIES, "r")).toEqual([]);
    expect(suggestCities(CITIES, "ri")).toEqual(["Richmond, VA", "Richmond, CA"]);
    expect(suggestCities(CITIES, "richmond c")).toEqual(["Richmond, CA"]);
  });
});
