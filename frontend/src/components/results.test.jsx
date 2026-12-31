import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import RANK_RESPONSE from "../test/rankResponse.json";
import PayTruck from "./PayTruck.jsx";
import RankedList from "./RankedList.jsx";

const BASE = { ...RANK_RESPONSE.results[0], meetsTarget: null };
const LOSER = {
  ...BASE, label: "B", nickname: "Dallas", profitPerDay: -50, netProfit: -200, profitPerMile: -0.22, losesMoney: true,
  lines: { grossRevenue: 800, fuelCost: 600, perMileCost: 200, tolls: 0, fixedCost: 200 },
};

describe("PayTruck", () => {
  it("shows what's kept first, then the cost that's picked", () => {
    render(<PayTruck result={{ ...BASE, totalMiles: 1200 }} dieselPrice={4} />);
    expect(screen.getByText("You keep")).toBeTruthy();
    expect(screen.getByText("$1,098.56")).toBeTruthy();
    expect(screen.getByText("55%")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fuel" }));
    expect(screen.getByText("$553.85")).toBeTruthy();
    expect(screen.getByText("28%")).toBeTruthy();
    expect(screen.getByText("$4.000 a gallon")).toBeTruthy();
    expect(screen.getByText("1,200 mi")).toBeTruthy(); // comma, like the breakdown (#35)
  });

  it("says when a cost is zero", () => {
    render(<PayTruck result={BASE} dieselPrice={4} />);
    fireEvent.click(screen.getByRole("button", { name: "Tolls" }));
    expect(screen.getByText("None on this load")).toBeTruthy();
  });

  it("never says 'keep' when the load loses money", () => {
    render(<PayTruck result={LOSER} dieselPrice={4} />);
    expect(screen.getByText("Not covered by the pay")).toBeTruthy();
    expect(screen.getByText("$200.00")).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
    expect(screen.queryByText(/you keep/i)).toBeNull();
  });
});

describe("RankedList", () => {
  const show = (results, props) => {
    const onSelect = vi.fn();
    render(<RankedList results={results} target={null} selected={results[0].label} onSelect={onSelect} {...props} />);
    return onSelect;
  };

  it("lists loads with their profit and picks one on tap", () => {
    const onSelect = show([BASE, LOSER]);
    expect(screen.getByText("$671.34")).toBeTruthy();
    expect(screen.getByText("Loses money")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /dallas/i }));
    expect(onSelect).toHaveBeenCalledWith("B");
  });

  it("doesn't call the top load best when every load loses money", () => {
    show([LOSER, { ...LOSER, label: "A" }]);
    expect(screen.getByText(/both loads lose money/i)).toBeTruthy();
    expect(screen.queryByText(/best load/i)).toBeNull();
  });

  it("says when the best load still misses the target", () => {
    show([{ ...BASE, meetsTarget: false }, LOSER], { target: 700 });
    expect(screen.getByText(/best load.*under your \$700\.00 target/i)).toBeTruthy();
  });

  it("shows warnings without a tap", () => {
    show([BASE, { ...LOSER, warnings: [{ code: "restart_needed", message: "Needs a 34-hr restart." }] }]);
    expect(screen.getByText("Needs a 34-hr restart.")).toBeTruthy();
  });
});
