import { useMemo, useState } from "react";
import { days, loadTitle, miles, money, perMile } from "../lib/format.js";
import { BOX_COUNT, PARTS, splitBoxes } from "../lib/boxes.js";
import TruckDrawing from "./TruckDrawing.jsx";
import styles from "./PayTruck.module.css";

const TABS = { fuelCost: "Fuel", perMileCost: "Upkeep", tolls: "Tolls", fixedCost: "Bills", keep: "Keep" };
const TITLES = {
  fuelCost: "Fuel",
  perMileCost: "Maintenance and tires",
  tolls: "Tolls",
  fixedCost: "Fixed costs",
  keep: "You keep",
};

/** The two facts behind each amount. Everything comes from the ranked answer, not the current inputs. */
function factsFor(part, r, dieselPrice) {
  switch (part) {
    case "fuelCost":
      return [
        ["Miles, loaded and empty", miles(r.totalMiles)],
        ...(dieselPrice ? [["Diesel", `$${dieselPrice.toFixed(3)} a gallon`]] : []),
      ];
    case "perMileCost":
      return [
        ["Miles, loaded and empty", miles(r.totalMiles)],
        ["Cost per mile", perMile(r.lines.perMileCost / r.totalMiles)],
      ];
    case "tolls":
      return [["Miles, loaded and empty", miles(r.totalMiles)]];
    case "fixedCost":
      return [
        ["Truck tied up", days(r.daysUsed)],
        ["Set by", r.daysBoundBy === "schedule" ? "Delivery appointment" : "Driving and duty time"],
      ];
    default:
      return [
        ["Board rate", perMile(r.boardRate)],
        [`${r.losesMoney ? "You lose" : "You keep"}, all ${miles(r.totalMiles)}`, perMile(Math.abs(r.profitPerMile))],
      ];
  }
}

/** lane: "Chester, VA to Atlanta, GA" when both cities are known. A truck whose trailer boxes are the load's pay. Pick a cost to light up its share. */
export default function PayTruck({ result: r, dieselPrice, lane }) {
  const [part, setPart] = useState("keep");
  const { parts, short } = useMemo(() => splitBoxes(r), [r]);
  const step = PARTS.indexOf(part);
  const uncovered = part === "keep" && r.losesMoney;
  const isShort = (i) => i >= BOX_COUNT - short;
  const isLit = (i) => (uncovered ? isShort(i) : parts[i] === part);

  const amount = part === "keep" ? Math.abs(r.netProfit) : r.lines[part];
  const share = Math.round((amount / r.lines.grossRevenue) * 100);

  return (
    <section className={`${styles.card} ${uncovered ? styles.loss : ""}`} aria-label={`Where the pay goes, ${loadTitle(r)}`}>
      <div className={styles.stage}>
        <h3>{loadTitle(r)}</h3>
        <p className={`${styles.sub} num`}>
          {lane ? `${lane}, ` : r.nickname && `Load ${r.label}, `}
          {miles(r.totalMiles)}, {days(r.daysUsed)}
        </p>
        <dl className={`${styles.stats} num`} aria-live="polite">
          <div>
            <dt>Load pays</dt>
            <dd>{money(r.lines.grossRevenue)}</dd>
          </div>
          <div>
            <dt>{uncovered ? "Not covered" : TITLES[part]}</dt>
            <dd className={styles.picked}>{money(amount)}</dd>
          </div>
          <div>
            <dt>Share of pay</dt>
            <dd>{share}%</dd>
          </div>
        </dl>
        <TruckDrawing isLit={isLit} labelFor={(i) => (isShort(i) ? "Short" : TABS[parts[i]])}
          onPick={(i) => parts[i] && setPart(parts[i])} />
        <div className={styles.steps} role="group" aria-label="Parts of the pay">
          {PARTS.map((p) => (
            <button key={p} type="button" aria-pressed={p === part} onClick={() => setPart(p)}>
              {p === "keep" && r.losesMoney ? "Short" : TABS[p]}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.info}>
        <div className={styles.infoHead}>
          <h3>{uncovered ? "Not covered by the pay" : amount > 0 ? "Details" : "None on this load"}</h3>
          <div className={styles.arrows}>
            <button type="button" aria-label="Previous part" disabled={step === 0} onClick={() => setPart(PARTS[step - 1])}>
              <Arrow d="M11 4 6 9l5 5" />
            </button>
            <button type="button" aria-label="Next part" disabled={step === PARTS.length - 1}
              onClick={() => setPart(PARTS[step + 1])}>
              <Arrow d="m7 4 5 5-5 5" />
            </button>
          </div>
        </div>
        <dl className={`${styles.facts} num`}>
          {factsFor(part, r, dieselPrice).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Arrow({ d }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
