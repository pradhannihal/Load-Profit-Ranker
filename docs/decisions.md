# Decisions

What we chose, why, and what we said no to. Newest first.
The full tech stack table is in [`PLAN.md`](../PLAN.md); the money rules are in [`formula.md`](formula.md).

## The short story (2026-12-30 to 12-31)

1. Looked at Inspora for ideas, built a mockup, and dropped the green theme for a clean white one (PR #15).
2. Added a map. The first one drew straight lines between cities, so it was redone with real truck roads and traffic.
3. Switched the map to Mapbox so its look can be changed (PR #16).
4. Tried several truck pictures. The drawn ones were rejected, and a real photo in the Xmethod style won (PR #17).
5. Added the real Mapbox and TomTom keys. That test found the truck height mistake, fixed before the map was merged.
6. Merged the truck, then the map, and updated the main folder.
7. Made the app remember routes, to protect the free limits (PR #18).

## Still open

- [ ] **Live diesel price:** needs a free EIA key in `backend/.env` (`EIA_API_KEY`). Until then the app uses a backup price of $6.380.
- [ ] **Try it on a real iPhone.** So far it's only been checked at phone size in a browser.
- [ ] **Before going online:** limit the Mapbox token to our website's address. The app only runs on this Mac for now.
- [ ] **Miles:** maybe fill them in from the truck route. For now you type them.
- [ ] **Dad's real numbers:** some settings are still placeholders until the interview.

## How we work

- **See it first.** Show a change running in the browser, then decide. Nothing gets merged until Nihal says so.
- **One pull request per change,** so one can be merged without waiting for another. GitHub's checks must pass first.
- **Borrow ideas, not artwork.** Inspora and Dribbble designs belong to their designers, so we build our own version.
- **Keys never go in the chat or on GitHub.** The TomTom key stays on the backend, like a password. The Mapbox `pk.` token is made to be seen in a browser.

## 2026-12-31

### Remember each truck route for 10 minutes (PR #18)
- **Choice:** the open page keeps each route for 10 minutes, then asks TomTom again. Code: `frontend/src/lib/routeMemory.js`.
- **Why:** tapping between loads asked for the same route every time and used up the free limit (20,000 routes a month).
- **Said no to:** saving routes on the server (TomTom's terms don't allow it), and keeping them longer (the traffic would be old).
- **Good to know:** failed routes aren't remembered. Refreshing the page clears everything.

### Don't spend the real API keys on testing
- **Choice:** tests use fake routes and a fake map. Real keys are only for checking the real service, with one or two calls.
- **Why:** the keys have monthly limits: 20,000 TomTom routes and 50,000 Mapbox map loads.

### Round the truck's size down, never up (PR #16)
- **Choice:** send TomTom 4.11 m for 13'6" and 2.59 m for 8'6".
- **Why:** 4.12 m is just over 13'6", so TomTom avoided roads that are fine for the truck. Newark came out about 50 miles too long.
- **Good to know:** this is for a standard 13'6" truck. A taller truck needs its real height.

## 2026-12-30

### A real photo for the truck, in the Xmethod style (PR #17)
- **Choice:** an edited free photo from Pexels, with 30 boxes on the trailer showing where the pay goes.
- **Why:** the drawn trucks looked AI-made. The idea comes from Xmethod's design on Dribbble; the picture is our own edit.
- **Said no to:** drawn trucks (even the realistic ones), the closer "Sogee" style, and copying a designer's own truck picture.
- **Good to know:** any cost above $0 gets at least one box. Box counts are rounded; the dollar amounts are exact.

### Mapbox draws the map, TomTom finds the road (PR #16)
- **Choice:** Mapbox with React for the look (all settings in `frontend/src/mapLook.js`), TomTom for routes trucks can use, with traffic.
- **Why:** we wanted full control of the look, and real truck roads.
- **Said no to:** straight lines between cities, and any made-up route. If there's no route, the app says why.
- **Also said no to:** OpenRouteService (no confirmed live traffic) and Mapbox's own directions (no truck setting).
- **If the map breaks,** the ranking stays on screen.
- **Good to know:** profit still uses the miles you type in, not the route's miles.

### Clean white look (PR #15)
- **Choice:** white, simple and modern, with one blue accent. Light mode only for now.
- **Why:** Nihal hated the green road-sign look, and it felt AI-made. Inspora's logistics tracking design was the inspiration.
- **Also changed:** three tabs (Offers, Results, Settings). Ranking opens Results, so the answer isn't below a long form.
