import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

// jsdom can't draw maps (no WebGL).
let mapCrash = false;
vi.mock("react-map-gl/mapbox", () => {
  const Show = ({ children }) => {
    if (mapCrash) throw new Error("map crashed");
    return children ?? null;
  };
  const Nothing = () => null;
  return { Map: Show, Marker: Show, Source: Show, Layer: Nothing, NavigationControl: Nothing,
    AttributionControl: Nothing, useMap: () => ({}) };
});

let rankBodies;
let routeBodies;
// Each test can swap what the fake server answers. A handler returns [status, body] or throws.
let server;
beforeEach(() => {
  chartTargets.length = 0;
  rankBodies = [];
  routeBodies = [];
  server = {
    fuel: () => [200, { price: 4, asOf: "2026-12-28", stale: false, source: "eia" }],
    rank: () => [200, RANK_RESPONSE],
  };
  vi.stubGlobal("fetch", vi.fn(async (url, options) => {
    let status = 200;
    let body = [];
    if (url.startsWith("/api/fuel")) [status, body] = await server.fuel(url);
    if (url === "/api/rank") {
      rankBodies.push(JSON.parse(options.body));
      [status, body] = await server.rank();
    }
    if (url === "/api/route") {
      routeBodies.push(JSON.parse(options.body));
      [status, body] = await server.route();
    }
    return { ok: status < 400, status, json: async () => body };
  }));
});

function saveSettings(overrides = {}) {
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
    fireEvent.click(screen.getByRole("button", { name: /^results$/i }));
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
    fireEvent.click(screen.getByRole("button", { name: /^offers$/i }));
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

const goTo = (name) => fireEvent.click(screen.getByRole("button", { name }));

describe("unknown fuel region (#1)", () => {
  it("shows a message instead of a blank page, and Settings can fix it", async () => {
    saveSettings({ fuelRegion: "ZZZ" });
    server.fuel = () => [422, { errors: [{ code: "invalid", field: "region", message: "Unknown region" }] }];
    render(<App />);
    expect(await screen.findByText(/unknown fuel region/i)).toBeTruthy();
    goTo(/^settings$/i);
    const select = screen.getByLabelText(/fuel region/i);
    expect(select.value).toBe("ZZZ");
    expect(screen.getByRole("option", { name: /pick your region/i })).toBeTruthy();
  });
});

describe("load errors after removing a load (#6)", () => {
  it("don't move onto the next load", async () => {
    saveSettings();
    localStorage.setItem("haulmath.loads.v1", JSON.stringify([
      { id: "a", postedRate: "2000", loadedMiles: "0" },
      { id: "b", postedRate: "2000", loadedMiles: "900" },
    ]));
    server.rank = () => [422, { errors: [{ field: "loads[0].loadedMiles", message: "Loaded miles must be more than 0." }] }];
    render(<App />);
    await clickRank();
    expect(screen.getByText("Loaded miles must be more than 0.")).toBeTruthy();
    goTo(/remove load a/i);
    expect(screen.queryByText("Loaded miles must be more than 0.")).toBeNull();
  });

  it("move with their load when an earlier load is removed", async () => {
    saveSettings();
    localStorage.setItem("haulmath.loads.v1", JSON.stringify([
      { id: "a", postedRate: "2000", loadedMiles: "900" },
      { id: "b", postedRate: "2000", loadedMiles: "0" },
    ]));
    server.rank = () => [422, { errors: [{ field: "loads[1].loadedMiles", message: "Loaded miles must be more than 0." }] }];
    render(<App />);
    await clickRank();
    goTo(/remove load a/i);
    const card = screen.getByRole("region", { name: "Load A" });
    expect(card.textContent).toContain("Loaded miles must be more than 0.");
  });
});

describe("diesel price error (#7)", () => {
  it("shows under the diesel field, without sending Dad to Settings", async () => {
    saveSettings();
    localStorage.setItem("haulmath.trip.v1", JSON.stringify({ dieselOverride: "0" }));
    server.rank = () => [422, { errors: [{ field: "truckSettings.dieselPrice", message: "Diesel price must be more than 0." }] }];
    render(<App />);
    await clickRank();
    expect(screen.getByText("Diesel price must be more than 0.")).toBeTruthy();
    expect(screen.queryByText(/^Settings: Diesel/)).toBeNull();
    expect(screen.queryByRole("button", { name: /fix in settings/i })).toBeNull();
  });

  it("says where to fix it, next to the Rank button", async () => {
    saveSettings();
    localStorage.setItem("haulmath.trip.v1", JSON.stringify({ dieselOverride: "0" }));
    server.rank = () => [422, { errors: [{ field: "truckSettings.dieselPrice", message: "Diesel price must be more than 0." }] }];
    render(<App />);
    await clickRank();
    const note = screen.getByText("Fix the diesel price at the top");
    const rankButton = screen.getByRole("button", { name: /check load|rank|re-rank/i });
    expect(note.parentElement).toBe(rankButton.parentElement);
    expect(screen.queryByRole("button", { name: /fix in settings/i })).toBeNull();
  });
});

describe("fuel price while loading (#18)", () => {
  it("doesn't show the old region's price under the new region's name", async () => {
    saveSettings();
    let finishSecond;
    server.fuel = (url) =>
      url.includes("R1Z")
        ? [200, { price: 4, asOf: "2026-12-28", stale: false, source: "eia" }]
        : new Promise((resolve) => (finishSecond = () => resolve([200, { price: 5, asOf: "2026-12-28", source: "eia" }])));
    render(<App />);
    expect(await screen.findByText("$4.000")).toBeTruthy();
    goTo(/^settings$/i);
    const select = screen.getByLabelText(/fuel region/i);
    fireEvent.change(select, { target: { value: select.options[1]?.value ?? "R5" } });
    goTo(/^offers$/i);
    expect(screen.queryByText("$4.000")).toBeNull();
    await act(async () => finishSecond());
    expect(screen.getByText("$5.000")).toBeTruthy();
  });

  it("can try again after the server was unreachable", async () => {
    saveSettings();
    let calls = 0;
    server.fuel = () => {
      calls += 1;
      if (calls === 1) throw new Error("offline");
      return [200, { price: 4, asOf: "2026-12-28", stale: false, source: "eia" }];
    };
    render(<App />);
    const retry = await screen.findByRole("button", { name: /try again/i });
    await act(async () => fireEvent.click(retry));
    expect(await screen.findByText("$4.000")).toBeTruthy();
  });
});

describe("leftover state (#21)", () => {
  it("New comparison clears an old server error", async () => {
    saveSettings();
    render(<App />);
    await clickRank();
    server.rank = () => {
      throw new Error("offline");
    };
    localStorage.clear();
    goTo(/^offers$/i);
    await clickRank();
    expect(screen.getByText(/server error|offline/i)).toBeTruthy();
    goTo(/new comparison/i);
    expect(screen.queryByText(/server error|offline/i)).toBeNull();
  });

  it("coming back from Settings doesn't jump to the old results", async () => {
    saveSettings();
    render(<App />);
    await clickRank();
    await screen.findByText(/your load/i);
    goTo(/^settings$/i);
    goTo(/^offers$/i);
    expect(screen.getByRole("heading", { name: /load offers/i })).toBeTruthy();
    expect(screen.queryByText(/your load/i)).toBeNull();
  });
});

describe("saved data (#36)", () => {
  it("starts normally when a saved value is null", () => {
    localStorage.setItem("haulmath.settings.v1", "null");
    localStorage.setItem("haulmath.trip.v1", "null");
    render(<App />);
    expect(screen.getByRole("heading", { name: /load offers/i })).toBeTruthy();
  });
});

describe("diesel price used (#19)", () => {
  it("is shown with the results", async () => {
    saveSettings();
    render(<App />);
    await clickRank();
    expect(await screen.findByText(/diesel used: \$4\.000 \(your price\)/i)).toBeTruthy();
  });
});

describe("a tap on Rank always shows something", () => {
  let shown;
  beforeEach(() => {
    shown = [];
    vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function () {
      shown.push(this);
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it("opens Results when it works", async () => {
    saveSettings();
    render(<App />);
    await clickRank();
    expect(screen.getByRole("button", { name: /^results$/i }).getAttribute("aria-current")).toBe("page");
    expect(shown).toHaveLength(0);
  });

  it("scrolls to the settings problem", async () => {
    saveSettings({ payoutPercent: "" });
    render(<App />);
    await clickRank();
    expect(shown.at(-1).textContent).toContain("Enter Your share.");
  });

  it("scrolls to the note about missing fixed costs, without calling the server", async () => {
    saveSettings({ fixedCosts: { truckPayment: "" } });
    render(<App />);
    await clickRank();
    expect(rankBodies).toHaveLength(0);
    expect(shown.at(-1).textContent).toContain("Enter your monthly fixed costs first.");
  });

  it("scrolls to the load field the server rejected", async () => {
    saveSettings();
    server.rank = () => [422, { errors: [{ field: "loads[0].loadedMiles", message: "Loaded miles must be more than 0." }] }];
    render(<App />);
    await clickRank();
    expect(shown.at(-1)).toBe(screen.getByLabelText(/^loaded/i));
  });

  it("doesn't scroll there again after a trip to Settings", async () => {
    saveSettings({ payoutPercent: "" });
    render(<App />);
    await clickRank();
    goTo(/^settings$/i);
    goTo(/^offers$/i);
    expect(shown).toHaveLength(1);
  });

  it("goes from Results to the problem when Re-rank is blocked", async () => {
    saveSettings();
    render(<App />);
    await clickRank();
    goTo(/^settings$/i);
    fireEvent.change(screen.getByLabelText(/^mpg/i), { target: { value: "" } });
    goTo(/^results$/i);
    await clickRank();
    expect(screen.getByText("Settings: Enter MPG.")).toBeTruthy();
  });
});

describe("Results tab before ranking", () => {
  it("points to Offers", () => {
    render(<App />);
    goTo(/^results$/i);
    expect(screen.getByText(/no results yet/i)).toBeTruthy();
    goTo(/go to offers/i);
    expect(screen.getByRole("heading", { name: /load offers/i })).toBeTruthy();
  });
});

describe("route map", () => {
  beforeEach(() => vi.stubEnv("VITE_MAPBOX_TOKEN", "pk.test"));
  afterEach(() => vi.unstubAllEnvs());

  const LEG = { miles: 530, minutes: 510, trafficDelayMinutes: 12, points: [[37.35, -77.44], [33.75, -84.39]] };
  const withCities = (extra) => {
    saveSettings();
    localStorage.setItem("haulmath.loads.v1", JSON.stringify([{ id: "a", postedRate: "2000", loadedMiles: "900",
      pickupLocation: "chester va", dropoffLocation: "Atlanta, GA", ...extra }]));
  };

  it("asks for the truck route between the cities and shows its miles, time and traffic", async () => {
    withCities();
    server.route = () => [200, { legs: [LEG], attribution: "© TomTom" }];
    render(<App />);
    await clickRank();
    expect(await screen.findByText("530 mi by truck, 8 h 30 min driving, 12 min of it in traffic")).toBeTruthy();
    expect(routeBodies).toEqual([{ stops: [[37.36, -77.44], [33.75, -84.39]] }]);
    expect(await screen.findByRole("region", { name: "Truck route: Chester, VA to Atlanta, GA" })).toBeTruthy();
    expect(screen.getByText(/chester, va to atlanta, ga, 900 mi/i)).toBeTruthy();
  });

  it("doesn't ask for the same route again after leaving Results and coming back", async () => {
    withCities();
    server.route = () => [200, { legs: [LEG], attribution: "© TomTom" }];
    render(<App />);
    await clickRank();
    await screen.findByText(/530 mi by truck/);
    goTo(/^offers$/i);
    goTo(/^results$/i);
    expect(await screen.findByText(/530 mi by truck/)).toBeTruthy();
    expect(routeBodies).toHaveLength(1);
  });

  it.each([
    [() => [503, { error: "no_key" }], /needs a TomTom key/],
    [() => [404, { error: "no_route" }], /no road route found/i],
    [() => { throw new Error("offline"); }, /couldn't get the truck route/i],
  ])("never draws a made-up line when there's no route", async (answer, message) => {
    withCities();
    server.route = answer;
    render(<App />);
    await clickRank();
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByRole("region", { name: /truck route/i })).toBeNull();
    expect(screen.getAllByText("$671.34").length).toBeGreaterThan(0);
  });

  it("asks for a Mapbox token, and doesn't look up a route it can't show", async () => {
    vi.stubEnv("VITE_MAPBOX_TOKEN", "");
    withCities();
    render(<App />);
    await clickRank();
    expect(await screen.findByText(/needs a Mapbox token/)).toBeTruthy();
    expect(routeBodies).toHaveLength(0);
  });

  it("keeps the ranking on screen when the map crashes", async () => {
    mapCrash = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    withCities();
    server.route = () => [200, { legs: [LEG], attribution: "© TomTom" }];
    render(<App />);
    await clickRank();
    expect(await screen.findByText(/couldn't load the map/i)).toBeTruthy();
    expect(screen.getAllByText("$671.34").length).toBeGreaterThan(0);
    mapCrash = false;
    vi.restoreAllMocks();
  });

  it("still ranks loads saved without cities, and says how to get a map", async () => {
    saveSettings();
    render(<App />);
    await clickRank();
    expect(rankBodies[0].loads[0]).toMatchObject({ pickupLocation: "", dropoffLocation: "" });
    expect(screen.getByText(/add pickup and drop-off cities/i)).toBeTruthy();
    expect(routeBodies).toHaveLength(0);
  });

  it("suggests towns while typing", async () => {
    saveSettings();
    render(<App />);
    const pickup = screen.getByLabelText(/pickup city/i);
    fireEvent.focus(pickup);
    fireEvent.change(pickup, { target: { value: "chester v" } });
    await vi.waitFor(() => expect([...pickup.list.options].map((o) => o.value)).toContain("Chester, VA"));
  });

  it("says when a town isn't on the map, without blocking the ranking", async () => {
    withCities({ pickupLocation: "Nowhereville, VA" });
    render(<App />);
    expect(await screen.findByText(/not on our map/i)).toBeTruthy();
    await clickRank();
    expect(rankBodies).toHaveLength(1);
    expect(await screen.findByText(/no map for load a/i)).toBeTruthy();
    expect(routeBodies).toHaveLength(0);
  });
});
