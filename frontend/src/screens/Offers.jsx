import { useEffect, useRef } from "react";
import DieselLine from "../components/DieselLine.jsx";
import LoadCard from "../components/LoadCard.jsx";
import TripContext from "../components/TripContext.jsx";
import { LETTERS, MAX_LOADS, emptyLoad } from "../lib/defaults.js";
import styles from "./Offers.module.css";

export default function Offers({
  settings,
  trip,
  setTrip,
  loads,
  setLoads,
  fuel,
  onRetryFuel,
  regionName,
  hasResults,
  errors,
  blockedCount,
  onBlockedShown,
  stale,
  busy,
  fixedTotal,
  serverError,
  onRank,
  onRemoveLoad,
  onNewComparison,
  onOpenSettings,
}) {
  const screenRef = useRef(null);
  // The diesel price error shows under the diesel field on this screen, not as a Settings problem.
  const settingsErrors = Object.entries(errors).filter(
    ([f]) => f.startsWith("truckSettings.") && f !== "truckSettings.dieselPrice",
  );
  const generalErrors = Object.entries(errors).filter(([f]) => f === "loads" || f === "");

  // When ranking is blocked, bring the reason into view. It can be far from the Rank button,
  // and without this a tap on Rank looks like it did nothing.
  useEffect(() => {
    if (!blockedCount) return;
    const reason =
      screenRef.current?.querySelector("[data-blocked]") ?? screenRef.current?.querySelector('[aria-invalid="true"]');
    reason?.scrollIntoView({ behavior: "smooth", block: "center" });
    reason?.focus({ preventScroll: true });
    onBlockedShown();
  }, [blockedCount, onBlockedShown]);

  return (
    <div ref={screenRef} className={styles.screen}>
      <div className={styles.top}>
        <TripContext trip={trip} onChange={setTrip} errors={errors} maxCycleHours={settings.advanced.maxCycleHours} />
        <DieselLine
          fuel={fuel}
          onRetry={onRetryFuel}
          regionName={regionName}
          override={trip.dieselOverride}
          onOverride={(v) => setTrip({ ...trip, dieselOverride: v })}
          error={errors["truckSettings.dieselPrice"]}
        />
      </div>

      <section className={styles.offers} aria-labelledby="offers-heading">
        <h2 id="offers-heading">Load offers</h2>
        <div className={styles.loads}>
          {loads.map((load, i) => (
            <LoadCard
              key={load.id}
              letter={LETTERS[i]}
              index={i}
              load={load}
              errors={errors}
              onChange={(next) => setLoads(loads.map((l) => (l.id === load.id ? next : l)))}
              onRemove={loads.length > 1 ? () => onRemoveLoad(load.id) : null}
            />
          ))}
          {loads.length < MAX_LOADS && (
            <button type="button" className={styles.addButton} onClick={() => setLoads([...loads, emptyLoad()])}>
              Add load {LETTERS[loads.length]}
            </button>
          )}
        </div>
      </section>

      {fixedTotal <= 0 && (
        <div className={styles.callout} role="status" tabIndex={-1} data-blocked>
          <p>
            <strong>Enter your monthly fixed costs first.</strong> Truck payment, insurance and so on. Profit per day
            means nothing without them.
          </p>
          <button type="button" className="button-main" onClick={onOpenSettings}>
            Open Settings
          </button>
        </div>
      )}

      {(settingsErrors.length > 0 || generalErrors.length > 0 || serverError) && (
        <div className={styles.errorBox} role="alert" tabIndex={-1} data-blocked>
          {serverError && <p>{serverError}</p>}
          {generalErrors.map(([f, m]) => (
            <p key={f}>{m}</p>
          ))}
          {settingsErrors.map(([f, m]) => (
            <p key={f}>Settings: {m}</p>
          ))}
          {settingsErrors.length > 0 && (
            <button type="button" className="button-main" onClick={onOpenSettings}>
              Fix in Settings
            </button>
          )}
        </div>
      )}

      <div className={styles.actions}>
        {/* The diesel field is at the top of this screen; the Rank button may be far below it. */}
        {errors["truckSettings.dieselPrice"] && (
          <p className={styles.actionError} role="alert">
            Fix the diesel price at the top
          </p>
        )}
        <button type="button" className={`button-main ${styles.rank}`} onClick={onRank} disabled={busy}>
          {busy ? "Ranking…" : stale ? "Re-rank" : loads.length > 1 ? "Rank loads" : "Check load"}
        </button>
        {hasResults && (
          <button type="button" className={styles.newButton} onClick={onNewComparison}>
            New comparison
          </button>
        )}
      </div>
    </div>
  );
}
