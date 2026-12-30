import { describe, expect, it } from "vitest";
import { dayCount, days, loadAxisName, loadTitle, miles } from "./format.js";

describe("format", () => {
  it("names a load by what Dad typed, or its letter", () => {
    expect(loadTitle({ label: "A", nickname: "" })).toBe("Load A");
    expect(loadTitle({ label: "A", nickname: "CH Robinson" })).toBe("CH Robinson");
    expect(loadAxisName({ label: "A", nickname: "CH Robinson" })).toBe("A – CH Robinson");
    expect(loadAxisName({ label: "B", nickname: "" })).toBe("B");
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
