import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import Breakdown from "../components/Breakdown.jsx";
import PayTruck from "../components/PayTruck.jsx";
import RankedList from "../components/RankedList.jsx";
import { findCity } from "../lib/cities.js";
import { driveTime, loadTitle, miles, money } from "../lib/format.js";
import MapBoundary from "../components/MapBoundary.jsx";
import { mapToken } from "../lib/mapToken.js";
import { useCities } from "../lib/useCities.js";
import { useRoute } from "../lib/useRoute.js";
import styles from "./Results.module.css";

const DIESEL_SOURCE = { manual: "your price", eia: "EIA weekly average", fallback: "fallback estimate" };

const WHY_TEXT = {
  grossRevenue: (x) => `earns ${money(x)} more per day of truck time`,
  fuelCost: (x) => `${money(x)} a day less in fuel`,
  perMileCost: (x) => `${money(x)} a day less in maintenance and tires`,
  tolls: (x) => `${money(x)} a day less in tolls`,
  fixedCost: (x) => `${money(x)} a day less in fixed costs`,
};

const Charts = lazy(() => import("../components/Charts.jsx"));
const RoadMap = lazy(() => import("../components/RoadMap.jsx"));

const ROUTE_PROBLEM = {
  no_token: "The map needs a Mapbox token in frontend/.env.local. The profit above doesn't depend on it.",
  bad_token: "Mapbox didn't accept the token in frontend/.env.local. The profit above doesn't depend on it.",
  no_map: "Couldn't load the map. The profit above doesn't depend on it.",
  no_key: "The truck route needs a TomTom key in backend/.env. The profit above doesn't depend on it.",
  no_route: "No road route found for this truck. Check the cities in Offers.",
  unreachable: "Couldn't get the truck route right now. The profit above doesn't depend on it.",
};

/** { A: [from, pickup, dropoff] } for every load whose two cities we know. `from` is left out if we don't. */
function townsByLoad(ranked, cities) {
  if (!ranked || !cities) return {};
  const from = findCity(cities, ranked.tripContext.currentLocation);
  const towns = {};
  for (const load of ranked.loads) {
    const pickup = findCity(cities, load.pickupLocation);
    const dropoff = findCity(cities, load.dropoffLocation);
    if (!pickup || !dropoff) continue;
    towns[load.label] = from && from.name !== pickup.name ? [from, pickup, dropoff] : [pickup, dropoff];
  }
  return towns;
}

/** data: the server's answer. ranked: the request it answered (cities included). */
export default function Results({
  data,
  ranked: request,
  previous,
  animate,
  onAnimated,
  target,
  usingEstimates,
  stale,
  busy,
  onRank,
  onNewComparison,
  onOpenOffers,
}) {
  const [selected, setSelected] = useState(data?.results[0]?.label);
  // Play the rolling numbers once per ranking, not every time this tab is opened.
  useEffect(() => {
    if (animate) onAnimated();
  }, [animate, onAnimated]);
  const hasCities = Boolean(request?.loads.some((l) => l.pickupLocation.trim() && l.dropoffLocation.trim()));
  const cities = useCities(hasCities);
  const towns = useMemo(() => townsByLoad(request, cities), [request, cities]);
  const shownLabel = data?.results.some((r) => r.label === selected) ? selected : data?.results[0]?.label;
  const lane = towns[shownLabel] ?? null;
  const token = mapToken();
  const [mapFailure, setMapFailure] = useState(null);
  const { status, route, error: routeError } = useRoute(token && !mapFailure ? lane : null);
  const error = lane && !token ? "no_token" : mapFailure ?? routeError;

  if (!data) {
    return (
      <section className={styles.empty}>
        <h2>No results yet</h2>
        <p>Enter your load offers and rank them to see which one pays best per day.</p>
        <button type="button" className="button-main" onClick={onOpenOffers}>
          Go to Offers
        </button>
      </section>
    );
  }

  const { results, ranked, whyItWon } = data;
  const shown = results.find((r) => r.label === shownLabel);
  const showMap = status === "ok" || status === "loading";
  const mapProblem = error ? ROUTE_PROBLEM[error] ?? ROUTE_PROBLEM.unreachable
    : hasCities && cities && !lane ? `No map for ${loadTitle(shown)}. Check its cities in Offers.` : null;
  const chartFallback = <p className={styles.loading}>Loading chart…</p>;

  return (
    <section aria-labelledby="results-heading" className={styles.results}>
      <h2 id="results-heading" className="visually-hidden">
        {ranked ? "Ranked by profit per day" : "Your load"}
      </h2>
      {stale && (
        <div className={styles.staleNote}>
          <p>You changed something. Tap Re-rank to update.</p>
          <button type="button" className="button-main" onClick={onRank} disabled={busy}>
            {busy ? "Ranking…" : "Re-rank"}
          </button>
        </div>
      )}

      <div className={`${styles.main} ${showMap ? styles.withMap : ""} ${stale ? styles.stale : ""}`}>
        {showMap && (
          <div className={styles.map}>
            {route && (
              <MapBoundary onFail={setMapFailure}>
                <Suspense fallback={null}>
                  <RoadMap route={route} onFail={setMapFailure} />
                </Suspense>
              </MapBoundary>
            )}
            <p className={styles.mapNote} role="status">
              {status === "loading" ? "Finding the truck route…" : routeSummary(route)}
            </p>
          </div>
        )}
        <div className={styles.side}>
          <RankedList results={results} target={target} selected={shown.label} onSelect={setSelected}
            previous={previous} animate={animate} />
          {ranked && whyItWon?.length > 0 && (
            <p className={styles.why}>
              <strong>Why it beats {loadTitle(results[1])}:</strong>{" "}
              {whyItWon.map((w) => WHY_TEXT[w.line](w.advantagePerDay)).join("; ")}.
            </p>
          )}
        </div>
        <PayTruck result={shown} dieselPrice={data.diesel?.price}
          lane={lane && `${lane.at(-2).name} to ${lane.at(-1).name}`} />
      </div>

      {mapProblem && <p className={styles.mapProblem}>{mapProblem}</p>}

      <details className={styles.more}>
        <summary>See all the numbers</summary>
        <div className={styles.moreBody}>
          <Suspense fallback={chartFallback}>
            <Charts which="profit" results={results} target={target} />
            <Charts which="more" results={results} />
          </Suspense>
          <Breakdown results={results} />
        </div>
      </details>

      <button type="button" className={`button-quiet ${styles.new}`} onClick={onNewComparison}>
        New comparison
      </button>

      <div className={styles.fine}>
        {showMap && (
          <p>
            The route is for a 13 ft 6 in, 80,000 lb truck with a 53 ft trailer, leaving now, from city to city. Dotted
            line: empty miles. Traffic changes, so check signs and your truck GPS. The profit uses the miles you
            entered. City locations: GeoNames.
          </p>
        )}
        {!hasCities && <p>Add pickup and drop-off cities in Offers to see each load on a map.</p>}
        {data.diesel && (
          <p>
            Diesel used: ${data.diesel.price.toFixed(3)} ({DIESEL_SOURCE[data.diesel.source] ?? data.diesel.source})
          </p>
        )}
        <p>
          Estimates from the numbers you entered, not financial advice. Check the rate con before you book.
          {usingEstimates && " Some settings are still placeholder estimates. Replace them in Settings."}
        </p>
      </div>
    </section>
  );
}

/** "545 mi by truck, 9 h 5 min driving, 12 min of it in traffic" */
function routeSummary({ legs }) {
  const total = (key) => legs.reduce((sum, leg) => sum + leg[key], 0);
  const delay = Math.round(total("trafficDelayMinutes"));
  return `${miles(total("miles"))} by truck, ${driveTime(total("minutes"))} driving${
    delay > 0 ? `, ${driveTime(delay)} of it in traffic` : ""
  }`;
}
