import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RANK_RESPONSE from "../test/rankResponse.json";
import ResultCard from "./ResultCard.jsx";

describe("ResultCard", () => {
  it("shows total miles with a comma, like the breakdown (#35)", () => {
    const r = { ...RANK_RESPONSE.results[0], totalMiles: 1200 };
    render(<ResultCard result={r} isWinner={false} why={[]} runnerUp={null} hasTarget={false} />);
    expect(screen.getByText(/\(all 1,200 mi\)/)).toBeTruthy();
  });
});
