import { useEffect, useMemo, useState } from "react";
import Header from "./components/Header.jsx";
import { fetchFuel, fetchRegions, rankLoads } from "./lib/api.js";
import { DEFAULT_SETTINGS, ESTIMATES, defaultTrip, emptyLoad, todayISO } from "./lib/defaults.js";
import { buildRankRequest, errorsByField, errorsWithoutLoad, fixedCostTotal } from "./lib/request.js";
import * as storage from "./lib/storage.js";
import { validateSettings } from "./lib/validate.js";
import Compare from "./screens/Compare.jsx";
import Settings from "./screens/Settings.jsx";
import styles from "./App.module.css";

const FALLBACK_REGIONS = [{ code: "R1Z", name: "Lower Atlantic (PADD 1C)" }];

function initialSettings() {
  const saved = storage.load("settings", {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    fixedCosts: { ...DEFAULT_SETTINGS.fixedCosts, ...saved.fixedCosts },
    advanced: { ...DEFAULT_SETTINGS.advanced, ...saved.advanced },
  };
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
  const [screen, setScreen] = useState("compare");
  const [settings, setSettings] = useState(initialSettings);
  const [trip, setTrip] = useState(initialTrip);
  const [loads, setLoads] = useState(initialLoads);
  const [regions, setRegions] = useState(FALLBACK_REGIONS);
  // { region, attempt, data } so a price is never shown under another region's name.
  const [fuel, setFuel] = useState(null);
  const [fuelAttempt, setFuelAttempt] = useState(0);
  const [response, setResponse] = useState(null);
  const [rankedBody, setRankedBody] = useState(null);
  // The target the shown results were ranked with, so the chart line matches the ✓/✗ badges.
  const [rankedTarget, setRankedTarget] = useState(null);
  const [errors, setErrors] = useState({});
  // Set once a rank is blocked by bad settings; from then on those errors update live.
  const [showSettingsErrors, setShowSettingsErrors] = useState(false);
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [rankCount, setRankCount] = useState(0);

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
  const usingEstimates = Object.keys(ESTIMATES).some((path) => {
    const value = path.startsWith("advanced.") ? settings.advanced[path.slice(9)] : settings[path];
    return value === ESTIMATES[path];
  });
  const settingsErrors = useMemo(() => validateSettings(settings), [settings]);
  const regionName = regions.find((r) => r.code === settings.fuelRegion)?.name ?? settings.fuelRegion;

  async function rank() {
    // Bad or missing settings are caught here instead of being replaced by server defaults.
    if (Object.keys(settingsErrors).length) {
      setShowSettingsErrors(true);
      return false;
    }
    setBusy(true);
    setServerError("");
    try {
      const data = await rankLoads(body);
      if (data.errors?.length) {
        setErrors(errorsByField(data.errors));
        return false;
      }
      setErrors({});
      setResponse(data);
      setRankedBody(JSON.stringify(body));
      setRankedTarget(body.truckSettings.targetProfitPerDay);
      setRankCount((n) => n + 1);
      return true;
    } catch (e) {
      setServerError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function newComparison() {
    setLoads([emptyLoad(), emptyLoad()]);
    setResponse(null);
    setErrors({});
    setServerError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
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
        {screen === "settings" ? (
          <Settings settings={settings} setSettings={setSettings} regions={regions} fixedTotal={fixedTotal}
            errors={{ ...errors, ...settingsErrors }} />
        ) : (
          <Compare
            settings={settings}
            trip={trip}
            setTrip={setTrip}
            loads={loads}
            setLoads={setLoads}
            fuel={currentFuel}
            onRetryFuel={() => setFuelAttempt((n) => n + 1)}
            regionName={regionName}
            response={response}
            target={rankedTarget}
            rankCount={rankCount}
            errors={showSettingsErrors ? { ...errors, ...settingsErrors } : errors}
            stale={stale}
            busy={busy}
            fixedTotal={fixedTotal}
            usingEstimates={usingEstimates}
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
