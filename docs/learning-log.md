# Learning Log

"Explain it back" notes, one section per milestone (PLAN.md §6).

## M0 checks (2026-10-06)

### EIA diesel price: reachable ✅
- Endpoint: `GET https://api.eia.gov/v2/petroleum/pri/gnd/data/`
- Params: `frequency=weekly`, `data[]=value`, `facets[duoarea][]=R1Z` (PADD 1C, Lower Atlantic),
  `facets[product][]=EPD2D` (No 2 Diesel), `sort[0][column]=period`, `sort[0][direction]=desc`, `length=1`
- Series id: `EMD_EPD2D_PTE_R1Z_DPG` (retail, $/gal)
- Latest: **$5.699/gal, period 2026-10-05**. That's $0.68 below the $6.38 US-average fallback in formula.md, so the region matters.
- Codes were found through `/v2/petroleum/pri/gnd/facet/duoarea` and `/facet/product`.
- Notes for `core/fuel.py` (M2):
  - `value` is a **string** (`"5.699"`), so convert it to float and validate it (> 0).
  - Use `period` as the "as of" date, not the fetch time (PLAN risk #7).
  - EIA returns an "incomplete return" warning even with `length=1`. Ignore `warnings`; don't treat them as errors.
  - zsh: put the URL in quotes and use `curl -g`, or `[]` gets read as a glob pattern.

### Free lane-level freight rates: partly exists, still deferred
- DAT, Truckstop, and Greenscreens lane rates are still paid.
- Freight Data Watch has a free API tier (100 req/day) with "market rates & top lanes". It covers major
  corridors only (e.g. DAL→ATL), and its sources are vague ("aggregated from multiple public and
  partner data sources"). It can't price a specific lane Dad is offered.
- DAT Trendlines: free national/regional averages, not lane prices.
- Verdict: no change to v1. Market comparison stays deferred (PLAN §1).

### In my own words
<!-- Nihal: 3–5 sentences on how an EIA v2 request is built (route, data, facets, sort/length)
     and why we cache the weekly price instead of calling EIA on every /rank request. -->

## M1: engine + CI (2026-10-07)

Built by Claude; Nihal explains it back. Code: `backend/core/`, tests: `backend/tests/`.

Things worth knowing:
- **Monthly fixed costs never change the ranking.** Fixed $/day = monthly ÷ working days, the same for every
  load, so it's subtracted equally from each load's profit/day. It still matters for the *verdict*
  (target met? loses money?), which is why results are blocked without it.
- Whole-day rounding uses `ceil(round(x, 9))`, so float noise (2.0000000001) doesn't turn 2 days into 3.
- The sort is stable: exact ties keep the order the loads were entered.

### In my own words
<!-- Nihal: walk through compute_load() for Load B in the cycle-limit test (cycleHoursRemaining=20).
     Why does B fall below C? Which line of code makes that happen? -->

## M2: fuel + local API (2026-10-07)

- `handlers/mapping.py` is the only place camelCase JSON meets snake_case Python. Error `field` paths
  come back in JSON names (`loads[1].loadedMiles`) so the UI can put the message next to the right input.
- `/rank` never calls EIA. It uses the cached price (or the override, or the $6.38 fallback). Only `/fuel`
  fetches, at most once a day per region. In M4 that becomes a weekly scheduled Lambda + DynamoDB.
- The EIA URL contains the API key, so the cache logs only the error *type* on failure, never the URL.
- macOS uses port 5000 for AirPlay, so Flask runs on 5001.

### In my own words
<!-- Nihal: what happens, step by step, when the phone taps RANK? Browser -> Vite proxy -> Flask -> mapping -> engine -> back. -->

## M3: frontend (2026-10-07)

- Two screens: **Compare** (trip, diesel line, up to 3 loads, RANK, results) and **Settings**.
  Settings, the trip and the loads are saved in the phone's localStorage (`haulmath.*.v1` keys).
- All math stays on the server. The frontend only formats numbers and builds the request (`src/lib/request.js`).
- Vega-Lite charts are lazy-loaded: Vega is ~290 kB gzipped, so it downloads only when results appear.
- Chart colors come from the same CSS variables as the page, so light/dark mode switches both.
- Tested in Chrome at 375 px (iPhone width), in light and dark mode, with the §6 example: the numbers match the fixtures.

### In my own words
<!-- Nihal: why does "Re-rank" appear only after you change something? (Hint: App.jsx compares the
     request body to the one that was last ranked.) -->

## Research: how Numeo Spot scores loads (2026-11-03)

- Numeo (an AI dispatcher on top of DAT) shows a per-load profit: rate − fuel − driver pay − tolls,
  and colors it green or a warning color against a threshold you set. Details: `docs/competitors/numeo.md`.
- It ignores how many days the load ties up the truck, fixed costs and maintenance. Profit per day is
  what makes Haul Math different.
- Things it has that we don't: automatic toll estimates and broker credit checks (paid data).

### In my own words
<!-- Nihal: using Numeo's blog example (A: $1,500, 500+180 mi; B: $1,460, 520+30 mi), when could A
     still win on profit per day? -->

## New look: white theme and Results screen (2026-12-30)

- Three tabs now: **Offers**, **Results** and **Settings**. Ranking opens Results, so the answer is never below a long form.
- If ranking is blocked, the app scrolls to the reason. Before, on a phone, a tap on Rank could look like it did nothing.
- The truck's 30 boxes are the load's pay. `lib/boxes.js` rounds each share down (but any cost above $0 gets at least
  one box), then gives the leftover boxes to the largest remainders, so they always add up to 30.
- Rolling numbers use the browser's own `element.animate()`, no library. They are off when the phone asks for reduced motion.
- Light theme only for now. Dark mode went away with the old road-sign theme.

### In my own words
<!-- Nihal: why can't we just round each share to the nearest box? (Try 33.3% / 33.3% / 33.3% of 40 boxes.) -->

## Route map (2026-12-30)

- Each load has a pickup and a drop-off city. If we know both, Results shows the truck route on a map.
- Two services: Mapbox draws the map (in the browser), TomTom finds the truck's road (through our backend, `/api/route`).
- The TomTom key is secret, so it stays on the backend. The Mapbox token is public by design, like a visitor badge.
- The look of the map (colors, labels, line, truck) is all in `frontend/src/mapLook.js`.
- If the map breaks, `MapBoundary` catches it, so the ranking stays on screen.
- TomTom gets the truck's size (13'6", 80,000 lb, 53 ft trailer), so it avoids roads closed to that truck, and uses traffic right now.
- If there's no route, the app says why. It never draws a made-up line.
- A long route has tens of thousands of points. `core/routing.py` drops the ones that don't change the shape (Douglas-Peucker).
- Towns come from a GeoNames list (`src/data/cities.json`, about 16,000 towns, built by `scripts/build-cities.cjs`).
  It's about 180 kB zipped, so it downloads only when a city box is used.
- The page remembers each route for 10 minutes (`lib/routeMemory.js`), so switching between loads doesn't use up TomTom calls.
- The profit still uses the typed miles, not the route's.

### In my own words
<!-- Nihal: why does the TomTom key stay on the backend when the Mapbox token doesn't? -->
