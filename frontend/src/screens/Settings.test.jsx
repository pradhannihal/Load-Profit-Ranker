import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../lib/defaults.js";
import { fixedCostTotal } from "../lib/request.js";
import { validateSettings } from "../lib/validate.js";
import Settings from "./Settings.jsx";

function renderSettings(overrides = {}) {
  const settings = {
    ...DEFAULT_SETTINGS,
    ...overrides,
    fixedCosts: { ...DEFAULT_SETTINGS.fixedCosts, ...overrides.fixedCosts },
  };
  render(
    <Settings settings={settings} setSettings={() => {}} regions={[{ code: "R1Z", name: "Lower Atlantic" }]}
      fixedTotal={fixedCostTotal(settings.fixedCosts)} errors={validateSettings(settings)} />,
  );
}

describe("Your share", () => {
  it("keeps its hint while the 'Enter Your share.' error shows", () => {
    renderSettings({ payoutPercent: "" });
    expect(screen.getByText("Enter Your share.")).toBeTruthy();
    expect(screen.getByText("93 if a dispatcher takes 7%.")).toBeTruthy();
  });
});

describe("fixed cost total", () => {
  it("shows the total when every fixed cost is valid", () => {
    renderSettings({ fixedCosts: { truckPayment: "2000", insurance: "1500" } });
    expect(screen.getByText("$3,500.00")).toBeTruthy();
  });

  it("shows 'Fix the errors above' instead of a total that leaves out a bad entry", () => {
    renderSettings({ fixedCosts: { truckPayment: "2000", insurance: "1500/mo" } });
    expect(screen.getByText("Fix the errors above")).toBeTruthy();
    expect(screen.queryByText("$2,000.00")).toBeNull();
  });
});
