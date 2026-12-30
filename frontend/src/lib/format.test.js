import { describe, expect, it } from "vitest";
import { dayCount, days, loadName, miles } from "./format.js";

describe("format", () => {
  it("loadName: long for cards, short for chart axes", () => {
    expect(loadName({ label: "A", nickname: "" })).toBe("Load A");
    expect(loadName({ label: "A", nickname: "CH Robinson" })).toBe("Load A – CH Robinson");
    expect(loadName({ label: "A", nickname: "CH Robinson" }, { short: true })).toBe("A – CH Robinson");
    expect(loadName({ label: "B", nickname: "" }, { short: true })).toBe("B");
  });

  it("dayCount rounds to 2 places and days() adds the unit", () => {
    expect(dayCount(1.23571)).toBe(1.24);
    expect(days(1)).toBe("1 day");
    expect(days(2.5)).toBe("2.5 days");
  });

  it("miles uses a thousands comma", () => {
    expect(miles(1200)).toBe("1,200 mi");
  });
});
