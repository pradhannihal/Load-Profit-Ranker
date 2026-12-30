import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import DieselLine from "./DieselLine.jsx";

const EIA = { price: 3.712, asOf: "2026-12-22", stale: false, source: "eia" };
const show = (props) =>
  render(<DieselLine fuel={EIA} regionName="Lower Atlantic" override="" onOverride={() => {}} {...props} />);

describe("DieselLine (#17, #20)", () => {
  it("shows a typed $ price once, as a number", () => {
    show({ override: "$3.50" });
    expect(screen.getByText("$3.500 – your price")).toBeTruthy();
  });

  it("treats spaces as no override, like the request does", () => {
    show({ override: "   " });
    expect(screen.getByText("$3.712")).toBeTruthy();
    expect(screen.queryByText(/your price/)).toBeNull();
  });

  it("shows the fallback price with cents", () => {
    show({ fuel: { price: 6.4, asOf: null, stale: true, source: "fallback" } });
    expect(screen.getByText(/Using \$6\.400 until it loads/)).toBeTruthy();
  });
});
