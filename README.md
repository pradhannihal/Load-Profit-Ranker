# Haul Math (Load Profit Ranker)

A phone-first web app that ranks 2–3 load offers, or checks one against a target, by
**profit per day of truck time**. It uses an owner-operator's real costs and this week's diesel price.
Built for my dad and a few of his trucking contacts.

The board rate a broker advertises (`$3.80/mi`) can hide a load that ties up the truck for 3 days.
Haul Math shows what's actually left per day, and why one load beats another.

> **Status:** Release 1 in progress. M1–M3 run locally; the AWS deploy (M4, tag `v0.1`) isn't done yet. The defaults are placeholders until Dad's
> real numbers are in (see `docs/dad-interview.md`). **Estimates only, not financial advice.**

## How the math works
Everything is in [`docs/formula.md`](docs/formula.md), the source of truth. In short:
`profit per day = (pay − fuel − maintenance/tires − tolls − fixed costs) ÷ days the truck is tied up`,
where days come from hours-of-service limits (incl. a 34-hr restart if needed) or the delivery
appointment, whichever is longer.

## Run it locally

You need Python 3.13 and Node 22.

**Backend** (Flask API on port 5001; macOS uses 5000 for AirPlay):
```bash
cd backend
python3.13 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env          # then paste your free EIA key into .env (never commit it)
flask --app local.app run --port 5001 --debug
```
With no key, the app still works and uses a fallback diesel price.

**Frontend** (in a second terminal):
```bash
cd frontend
npm install
npm run dev -- --host
```
Open http://localhost:5173. To use it **on a phone**, put the phone on the same Wi-Fi, open
`http://<your-laptop-ip>:5173` (Vite prints it as "Network"), then use Share → **Add to Home Screen**.
The phone only talks to Vite, which forwards `/api` to Flask.

**Tests and lint:**
```bash
(cd backend && pytest && ruff check . && ruff format --check .)
(cd frontend && npm run lint && npm test && npm run build)
```
CI runs all of these on every pull request.

## Layout
```
backend/core/       pure Python engine: config, models, validation, engine, fuel (no network, no clock)
backend/handlers/   JSON <-> engine mapping (the only camelCase/snake_case boundary)
backend/local/      Flask dev API + EIA fuel cache
backend/tests/      pytest, incl. every docs/formula.md §6 worked example
frontend/src/       React (Vite) + CSS Modules + Vega-Lite charts
docs/               formula, learning log, Dad interview sheet, ideas, competitor notes, session handoffs
```

## Configuration & secrets
| Value | Where |
|---|---|
| EIA API key | `backend/.env` (gitignored). In AWS later: SSM Parameter Store |
| Mapbox public token (the map) | `frontend/.env.local`, as `VITE_MAPBOX_TOKEN`. Free at [mapbox.com](https://console.mapbox.com/account/access-tokens/). The browser can see it, so use only a public `pk.` token |
| TomTom API key (truck routes) | Same place as the EIA key. Free at [developer.tomtom.com](https://developer.tomtom.com). Without these two, everything but the map works |
| Truck settings | The phone's browser storage only. Use Settings → Backup to keep a copy |

## Roadmap
See [`PLAN.md`](PLAN.md): R1.5 adds routed miles, and R2 adds accounts on AWS.
What I learned: [`docs/learning-log.md`](docs/learning-log.md).

## Credits
Town names and locations: [GeoNames](https://www.geonames.org), CC BY 4.0. Map and traffic colors: [Mapbox](https://www.mapbox.com) (change the look in `frontend/src/mapLook.js`). Truck routes: [TomTom](https://www.tomtom.com). Truck picture: edited from [a Pexels photo](https://www.pexels.com/photo/white-semi-truck-with-tanker-trailer-parked-on-road-40362574/) (free to use and edit).
