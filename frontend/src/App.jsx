import { useCallback, useEffect, useMemo, useState } from "react";
import Header from "./components/Header.jsx";
import { fetchFuel, fetchRegions, rankLoads } from "./lib/api.js";
import { FALLBACK_REGIONS, defaultTrip, emptyLoad, todayISO } from "./lib/defaults.js";
import { buildRankRequest, errorsByField, errorsWithoutLoad, fixedCostTotal } from "./lib/request.js";
import { mergeSettings, usesEstimates } from "./lib/settings.js";
import * as storage from "./lib/storage.js";
import { validateSettings } from "./lib/validate.js";
import Offers from "./screens/Offers.jsx";
import Results from "./screens/Results.jsx";
import Settings from "./screens/Settings.jsx";
import styles from "./App.module.css";

function initialSettings() {
  return mergeSettings(storage.load("settings", {}));
}

function initialTrip() {
  // Remember location, cycle hours and fuel price; the date always starts at today.
  return { ...defaultTrip(), ...storage.load("trip", {}), availableDate: todayISO() };
}

function initialLoads() {
  const saved = storage.load("loads", null);
  return Array.isArray(saved) && saved.length ? saved : [emptyLoad(), emptyLoad()];
}

export default function App() {
  const [screen, setScreen] = useState("offers");
  const [settings, setSettings] = useState(initialSettings);
  const [trip, setTrip] = useState(initialTrip);
  const [loads, setLoads] = useState(initialLoads);
  const [regions, setRegions] = useState(FALLBACK_REGIONS);
  // { region, attempt, data } so a price is never shown under another region's name.
  const [fuel, setFuel] = useState(null);
  const [fuelAttempt, setFuelAttempt] = useState(0);
  const [response, setResponse] = useState(null);
  // The ranking before this one, so the results can move from the old order to the new.
  const [previousResults, setPreviousResults] = useState(null);
  const [animateResults, setAnimateResults] = useState(false);
  const [rankedBody, setRankedBody] = useState(null);
  // The target the shown results were ranked with, so the target line and notes match the ranking.
  const [rankedTarget, setRankedTarget] = useState(null);
  const [errors, setErrors] = useState({});
  // Set once a rank is blocked by bad settings; from then on those errors update live.
  const [showSettingsErrors, setShowSettingsErrors] = useState(false);
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [rankCount, setRankCount] = useState(0);
  // Goes up when ranking is blocked; Offers then scrolls to the reason and sets it back to 0.
  const [blockedCount, setBlockedCount] = useState(0);
  const clearBlocked = useCallback(() => setBlockedCount(0), []);
  const stopAnimating = useCallback(() => setAnimateResults(false), []);

  useEffect(() => storage.save("settings", settings), [settings]);
  useEffect(() => storage.save("trip", trip), [trip]);
  useEffect(() => storage.save("loads", loads), [loads]);

  useEffect(() => {
    fetchRegions()
      .then((r) => Array.isArray(r) && r.length && setRegions(r))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let current = true;
    const region = settings.fuelRegion;
    const done = (data) => current && setFuel({ region, attempt: fuelAttempt, data });
    fetchFuel(region)
      .then(done)
      .catch((e) => done({ error: e.message, unreachable: Boolean(e.unreachable) }));
    return () => {
      current = false;
    };
  }, [settings.fuelRegion, fuelAttempt]);
  const currentFuel = fuel?.region === settings.fuelRegion && fuel.attempt === fuelAttempt ? fuel.data : null;

  const fixedTotal = fixedCostTotal(settings.fixedCosts);
  const body = useMemo(() => buildRankRequest(settings, trip, loads), [settings, trip, loads]);
  const stale = response != null && JSON.stringify(body) !== rankedBody;
  // The cities as they were when ranked, so the map matches the results even after edits.
  const ranked = useMemo(() => (rankedBody ? JSON.parse(rankedBody) : null), [rankedBody]);
  const usingEstimates = usesEstimates(settings);
  const settingsErrors = useMemo(() => validateSettings(settings), [settings]);
  const regionName = regions.find((r) => r.code === settings.fuelRegion)?.name ?? settings.fuelRegion;

  // Results has its own Re-rank button, but every message about what to fix is on Offers.
  function showBlocked() {
    setScreen("offers");
    setBlockedCount((n) => n + 1);
  }

  async function rank() {
    // Bad or missing settings are caught here instead of being replaced by server defaults.
    if (Object.keys(settingsErrors).length) {
      setShowSettingsErrors(true);
      showBlocked();
      return;
    }
    if (fixedTotal <= 0) {
      showBlocked();
      return;
    }
    setBusy(true);
    setServerError("");
    try {
      const data = await rankLoads(body);
      if (data.errors?.length) {
        setErrors(errorsByField(data.errors));
        showBlocked();
        return;
      }
      setErrors({});
      setPreviousResults(response?.results ?? null);
      setResponse(data);
      setAnimateResults(true);
      setRankedBody(JSON.stringify(body));
      setRankedTarget(body.truckSettings.targetProfitPerDay);
      setRankCount((n) => n + 1);
      navigate("results");
    } catch (e) {
      setServerError(e.message);
      showBlocked();
    } finally {
      setBusy(false);
    }
  }

  function newComparison() {
    setLoads([emptyLoad(), emptyLoad()]);
    setResponse(null);
    setErrors({});
    setServerError("");
    navigate("offers");
  }

  function removeLoad(id) {
    const index = loads.findIndex((l) => l.id === id);
    setLoads(loads.filter((l) => l.id !== id));
    setErrors(errorsWithoutLoad(errors, index));
  }

  function navigate(next) {
    setScreen(next);
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <Header screen={screen} onNavigate={navigate} />
      <main className={styles.main}>
        {screen === "settings" && (
          <Settings settings={settings} setSettings={setSettings} regions={regions} fixedTotal={fixedTotal}
            errors={{ ...errors, ...settingsErrors }} />
        )}
        {screen === "results" && (
          <Results
            key={rankCount}
            data={response}
            ranked={ranked}
            previous={previousResults}
            animate={animateResults}
            onAnimated={stopAnimating}
            target={rankedTarget}
            usingEstimates={usingEstimates}
            stale={stale}
            busy={busy}
            onRank={rank}
            onNewComparison={newComparison}
            onOpenOffers={() => navigate("offers")}
          />
        )}
        {screen === "offers" && (
          <Offers
            settings={settings}
            trip={trip}
            setTrip={setTrip}
            loads={loads}
            setLoads={setLoads}
            fuel={currentFuel}
            onRetryFuel={() => setFuelAttempt((n) => n + 1)}
            regionName={regionName}
            hasResults={response != null}
            errors={showSettingsErrors ? { ...errors, ...settingsErrors } : errors}
            blockedCount={blockedCount}
            onBlockedShown={clearBlocked}
            stale={stale}
            busy={busy}
            fixedTotal={fixedTotal}
            serverError={serverError}
            onRank={rank}
            onRemoveLoad={removeLoad}
            onNewComparison={newComparison}
            onOpenSettings={() => navigate("settings")}
          />
        )}
      </main>
    </>
  );
}
