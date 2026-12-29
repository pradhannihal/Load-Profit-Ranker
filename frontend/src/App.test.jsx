import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";
import { DEFAULT_SETTINGS } from "./lib/defaults.js";
import RANK_RESPONSE from "./test/rankResponse.json";

// Record the target each chart is drawn with instead of loading Vega.
const chartTargets = [];
vi.mock("./components/Charts.jsx", () => ({
  default: ({ which, target }) => {
    if (which === "profit") chartTargets.push(target);
    return null;
  },
}));

let rankBodies;
beforeEach(() => {
  chartTargets.length = 0;
  rankBodies = [];
  vi.stubGlobal("fetch", vi.fn(async (url, options) => {
    let body = [];
    if (url.startsWith("/api/fuel")) body = { price: 4, asOf: "2026-12-28", stale: false, source: "eia" };
    if (url === "/api/rank") {
      rankBodies.push(JSON.parse(options.body));
      body = RANK_RESPONSE;
    }
    return { ok: true, status: 200, json: async () => body };
  }));
});

function saveSettings(overrides) {
  localStorage.setItem(
    "haulmath.settings.v1",
    JSON.stringify({
      ...DEFAULT_SETTINGS,
      payoutPercent: "100",
      ...overrides,
      fixedCosts: { ...DEFAULT_SETTINGS.fixedCosts, truckPayment: "2000", ...overrides.fixedCosts },
    }),
  );
  localStorage.setItem("haulmath.loads.v1", JSON.stringify([{ id: "a", postedRate: "2000", loadedMiles: "900" }]));
}

async function clickRank() {
  await act(async () => fireEvent.click(screen.getByRole("button", { name: /check load|rank|re-rank/i })));
}

describe("target line (#5)", () => {
  it("draws the target the server was sent, even with a $ sign", async () => {
    saveSettings({ targetProfitPerDay: "$300" });
    render(<App />);
    await clickRank();
    await screen.findByText(/your load/i);
    expect(rankBodies[0].truckSettings.targetProfitPerDay).toBe(300);
    expect(chartTargets.at(-1)).toBe(300);
  });

  it("keeps showing the ranked target after the setting is edited, until Re-rank", async () => {
    saveSettings({ targetProfitPerDay: "300" });
    render(<App />);
    await clickRank();
    await screen.findByText(/your load/i);
    fireEvent.click(screen.getByRole("button", { name: /^settings$/i }));
    fireEvent.change(screen.getByLabelText(/lowest profit per day/i), { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: /^done$/i }));
    expect(await screen.findByText(/tap re-rank/i)).toBeTruthy();
    expect(chartTargets.at(-1)).toBe(300);
  });
});

describe("settings errors block ranking (#2, #4)", () => {
  it("doesn't call the server when a setting is bad, and says what to fix", async () => {
    saveSettings({ mpg: "", fixedCosts: { insurance: "1500/mo" } });
    render(<App />);
    await clickRank();
    expect(rankBodies).toHaveLength(0);
    expect(screen.getByText("Settings: Enter MPG.")).toBeTruthy();
    expect(screen.getByText("Settings: Insurance must be a number.")).toBeTruthy();
  });

  it("clears the message once the setting is fixed, without re-ranking", async () => {
    saveSettings({ mpg: "" });
    render(<App />);
    await clickRank();
    expect(screen.getByText("Settings: Enter MPG.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^settings$/i }));
    fireEvent.change(screen.getByLabelText(/^mpg/i), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: /^done$/i }));
    expect(screen.queryByText("Settings: Enter MPG.")).toBeNull();
  });

  it("shows the error next to the field in Settings while typing", async () => {
    saveSettings({});
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /^settings$/i }));
    fireEvent.change(screen.getByLabelText(/^insurance/i), { target: { value: "-5" } });
    expect(screen.getByText("Insurance can't be negative.")).toBeTruthy();
  });
});
