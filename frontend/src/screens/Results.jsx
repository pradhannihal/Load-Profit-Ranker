import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import Breakdown from "../components/Breakdown.jsx";
import PayTruck from "../components/PayTruck.jsx";
import RankedList from "../components/RankedList.jsx";
import { findCity } from "../lib/cities.js";
import { loadTitle, money } from "../lib/format.js";
import { useCities } from "../lib/useCities.js";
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
const RouteMap = lazy(() => import("../components/RouteMap.jsx"));

/** { A: { from, pickup, dropoff } } for every load whose two cities we know. */
function routesOf(ranked, cities) {
  if (!ranked || !cities) return {};
  const from = findCity(cities, ranked.tripContext.currentLocation);
  const routes = {};
  for (const load of ranked.loads) {
    const pickup = findCity(cities, load.pickupLocation);
    const dropoff = findCity(cities, load.dropoffLocation);
    if (pickup && dropoff) routes[load.label] = { from, pickup, dropoff };
  }
  return routes;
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
  const showMap = Boolean(request?.loads.some((l) => l.pickupLocation.trim() && l.dropoffLocation.trim()));
  const cities = useCities(showMap);
  const routes = useMemo(() => routesOf(request, cities), [request, cities]);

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
  const shown = results.find((r) => r.label === selected) ?? results[0];
  const route = routes[shown.label] ?? null;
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
            {cities && (
              <Suspense fallback={null}>
                <RouteMap route={route} cities={cities} />
              </Suspense>
            )}
            {cities && !route && (
              <p className={styles.mapNote}>No route for {loadTitle(shown)} yet. Check its cities in Offers.</p>
            )}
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
          lane={route && `${route.pickup.name} to ${route.dropoff.name}`} />
      </div>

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
        {showMap ? (
          <p>
            Map lines go straight between cities, not along the roads. Dotted line: empty miles. The profit uses the
            miles you entered. City locations: GeoNames.
          </p>
        ) : (
          <p>Add pickup and drop-off cities in Offers to see each load on a map.</p>
        )}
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
