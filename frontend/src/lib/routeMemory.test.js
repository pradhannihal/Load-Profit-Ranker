import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRoute } from "./routeMemory.js";

const ATLANTA = "[[37.36,-77.44],[33.75,-84.39]]";
const NEWARK = "[[37.27,-76.71],[40.73,-74.17]]";
const MINUTE = 60_000;

describe("getRoute", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ legs: [] }) })));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("asks once per road when you switch back and forth", async () => {
    const first = await getRoute(ATLANTA);
    await getRoute(NEWARK);
    expect(await getRoute(ATLANTA)).toBe(first);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("shares one request when asked twice at the same moment", async () => {
    await Promise.all([getRoute(ATLANTA), getRoute(ATLANTA)]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("asks again after 10 minutes, for fresh traffic", async () => {
    await getRoute(ATLANTA);
    vi.advanceTimersByTime(9 * MINUTE);
    await getRoute(ATLANTA);
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(MINUTE);
    await getRoute(ATLANTA);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("doesn't remember a failure", async () => {
    fetch.mockRejectedValueOnce(new Error("offline"));
    await expect(getRoute(ATLANTA)).rejects.toThrow("offline");
    await expect(getRoute(ATLANTA)).resolves.toBeTruthy();
  });
});
