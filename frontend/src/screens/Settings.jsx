import { useState } from "react";
import Field from "../components/Field.jsx";
import { FIXED_COST_ITEMS } from "../lib/defaults.js";
import { money } from "../lib/format.js";
import { isEstimate, mergeSettings } from "../lib/settings.js";
import styles from "./Settings.module.css";

export default function Settings({ settings, setSettings, regions, fixedTotal, errors }) {
  const set = (key) => (value) => setSettings({ ...settings, [key]: value });
  const setFixed = (key) => (value) => setSettings({ ...settings, fixedCosts: { ...settings.fixedCosts, [key]: value } });
  const setAdv = (key) => (value) => setSettings({ ...settings, advanced: { ...settings.advanced, [key]: value } });
  const err = (path) => errors[`truckSettings.${path}`];
  const est = (path) => isEstimate(settings, path);
  // A total that silently skips a bad entry would look right and be wrong.
  const fixedCostsInvalid = FIXED_COST_ITEMS.some(([key]) => err(`fixedCosts.${key}`));

  return (
    <div className={styles.screen}>
      <p className={styles.intro}>
        Set these once. They stay on this phone. <strong>Estimate</strong> tags mark placeholder numbers;
        replace them with yours.
      </p>

      <section className={styles.card}>
        <h2>Monthly fixed costs, $</h2>
        <div className={styles.rows}>
          {FIXED_COST_ITEMS.map(([key, label]) => (
            <Field row key={key} label={label} value={settings.fixedCosts[key]} onChange={setFixed(key)}
              placeholder="0" error={err(`fixedCosts.${key}`)} />
          ))}
        </div>
        <p className={`${styles.total} num`} aria-live="polite">
          {fixedCostsInvalid ? (
            <strong>Fix the errors above</strong>
          ) : (
            <>
              Total: <strong>{money(fixedTotal)}</strong> / month
            </>
          )}
        </p>
        {err("monthlyFixedCosts") && <p className={styles.error}>{err("monthlyFixedCosts")}</p>}
      </section>

      <section className={styles.card}>
        <h2>Your truck</h2>
        <div className={styles.rows}>
          <div className={styles.select}>
            <label htmlFor="fuel-region">Fuel region (EIA)</label>
            <select id="fuel-region" value={settings.fuelRegion} onChange={(e) => set("fuelRegion")(e.target.value)}>
              {/* Without this, an unknown saved region would look like the first option and couldn't be picked. */}
              {!regions.some((r) => r.code === settings.fuelRegion) && (
                <option value={settings.fuelRegion} disabled>
                  Pick your region
                </option>
              )}
              {regions.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <Field row label="MPG" value={settings.mpg} onChange={set("mpg")} estimate={est("mpg")} error={err("mpg")} />
          <Field row label="Your share" unit="%" value={settings.payoutPercent}
            onChange={set("payoutPercent")} hint="93 if a dispatcher takes 7%." error={err("payoutPercent")} />
          <Field row label="Maintenance" unit="$/mi" value={settings.maintenanceCpm} onChange={set("maintenanceCpm")}
            estimate={est("maintenanceCpm")} error={err("maintenanceCpm")} />
          <Field row label="Tires" unit="$/mi" value={settings.tiresCpm} onChange={set("tiresCpm")}
            estimate={est("tiresCpm")} error={err("tiresCpm")} />
          <Field row label="Other" unit="$/mi" value={settings.otherCpm} onChange={set("otherCpm")}
            error={err("otherCpm")} />
        </div>
      </section>

      <section className={styles.card}>
        <h2>Your rules</h2>
        <Field label="Lowest profit per day you'd take" unit="$/day" value={settings.targetProfitPerDay}
          onChange={set("targetProfitPerDay")} placeholder="Optional" error={err("targetProfitPerDay")} />
        <fieldset className={styles.fieldset}>
          <legend>When you finish a load midday…</legend>
          <label className={styles.radio}>
            <input type="radio" name="rounding" checked={settings.daysRoundingMode === "fractional"}
              onChange={() => set("daysRoundingMode")("fractional")} />
            <span>
              <strong>I keep rolling.</strong> Count part-days (1.2 days).
            </span>
          </label>
          <label className={styles.radio}>
            <input type="radio" name="rounding" checked={settings.daysRoundingMode === "whole"}
              onChange={() => set("daysRoundingMode")("whole")} />
            <span>
              <strong>The day is done.</strong> Round up to whole days (2 days).
            </span>
          </label>
        </fieldset>
      </section>

      <details className={styles.card}>
        <summary>Advanced</summary>
        <div className={styles.rows}>
          <Field row label="Average speed" unit="mph" value={settings.advanced.avgSpeedMph} onChange={setAdv("avgSpeedMph")}
            estimate={est("advanced.avgSpeedMph")} error={err("advanced.avgSpeedMph")} hint="Including stops" />
          <Field row label="Buffer per load" unit="h" value={settings.advanced.bufferHours} onChange={setAdv("bufferHours")}
            estimate={est("advanced.bufferHours")} error={err("advanced.bufferHours")} hint="Pre-trip, fuel, loading" />
          <Field row label="Days worked/mo" value={settings.advanced.workingDaysPerMonth}
            onChange={setAdv("workingDaysPerMonth")} estimate={est("advanced.workingDaysPerMonth")}
            error={err("advanced.workingDaysPerMonth")} />
          <div className={styles.select}>
            <label htmlFor="cycle">Hours-of-service cycle</label>
            <select id="cycle" value={settings.advanced.maxCycleHours}
              onChange={(e) => setAdv("maxCycleHours")(e.target.value)}>
              <option value="70">70 hours / 8 days</option>
              <option value="60">60 hours / 7 days</option>
            </select>
          </div>
        </div>
      </details>

      <Backup settings={settings} setSettings={setSettings} />
    </div>
  );
}

function Backup({ settings, setSettings }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");

  async function copy() {
    const json = JSON.stringify(settings);
    try {
      await navigator.clipboard.writeText(json);
      setMessage("Copied. Paste it into Notes or a text to yourself.");
    } catch {
      setText(json);
      setMessage("Couldn't copy automatically. Select the text below and copy it.");
    }
  }

  function restore() {
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed !== "object" || parsed === null || !parsed.fixedCosts) throw new Error("bad");
      setSettings(mergeSettings(parsed));
      setMessage("Settings restored.");
      setText("");
    } catch {
      setMessage("That doesn't look like a Haul Math settings backup.");
    }
  }

  return (
    <section className={styles.card}>
      <h2>Backup</h2>
      <p className={styles.small}>
        iPhone Safari can clear saved data. Keep a copy, or add Haul Math to your home screen.
      </p>
      <div className={styles.buttons}>
        <button type="button" className="button-quiet" onClick={copy}>
          Copy my settings
        </button>
      </div>
      <label htmlFor="restore">Paste a backup to restore</label>
      <textarea id="restore" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      <div className={styles.buttons}>
        <button type="button" className="button-quiet" onClick={restore} disabled={!text.trim()}>
          Restore settings
        </button>
      </div>
      {message && (
        <p className={styles.small} role="status">
          {message}
        </p>
      )}
    </section>
  );
}
