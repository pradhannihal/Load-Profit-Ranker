import { lazy, Suspense, useEffect, useState } from "react";
import Breakdown from "../components/Breakdown.jsx";
import PayTruck from "../components/PayTruck.jsx";
import RankedList from "../components/RankedList.jsx";
import { loadTitle, money } from "../lib/format.js";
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

export default function Results({
  data,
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

      <div className={`${styles.main} ${stale ? styles.stale : ""}`}>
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
        <PayTruck result={shown} dieselPrice={data.diesel?.price} />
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
