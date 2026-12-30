import { useLayoutEffect, useRef } from "react";
import { loadTitle, money } from "../lib/format.js";
import { canAnimate } from "../lib/motion.js";
import RollingMoney from "./RollingMoney.jsx";
import styles from "./RankedList.module.css";

const ALL_LOSE = { 1: "This load loses money.", 2: "Both loads lose money. This one loses less." };

function topNote(r, count, target) {
  if (r.losesMoney) return ALL_LOSE[count] ?? "Every load loses money. This one loses the least.";
  const start = count > 1 ? "Best load. Profit" : "Profit";
  return `${start} a day after all costs.${targetNote(r, target)}`;
}

function targetNote(r, target) {
  if (target == null || r.meetsTarget == null) return "";
  return r.meetsTarget ? ` Meets your ${money(target)} target.` : ` Under your ${money(target)} target.`;
}

function rowNote(r, best, target) {
  if (r.losesMoney) return "Loses money";
  if (target != null && r.meetsTarget === false) return `Under your ${money(target)} target`;
  const gap = best.profitPerDay - r.profitPerDay;
  return gap < 0.005 ? "Same profit a day" : `${money(gap)} a day less`;
}

/**
 * Loads best first, as buttons that pick which one the truck shows.
 * previous: the last ranking, so numbers roll and rows slide from where they were.
 */
export default function RankedList({ results, target, selected, onSelect, previous, animate }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    if (!animate || !previous || !canAnimate()) return;
    const rows = [...ref.current.children];
    const tops = rows.map((el) => el.getBoundingClientRect().top);
    results.forEach((r, i) => {
      const was = previous.findIndex((p) => p.label === r.label);
      if (was === -1 || was === i || tops[was] === undefined) return;
      rows[i].animate([{ transform: `translateY(${tops[was] - tops[i]}px)` }, { transform: "none" }], {
        duration: 520,
        easing: "cubic-bezier(.25,1,.3,1)",
      });
    });
  }, [animate, previous, results]);

  return (
    <ol ref={ref} className={styles.list}>
      {results.map((r, i) => (
        <li key={r.label} className={`${i === 0 ? styles.top : ""} ${r.losesMoney ? styles.loss : ""}`}>
          <button type="button" className={styles.row} aria-pressed={r.label === selected}
            onClick={() => onSelect(r.label)}>
            <span className={styles.name}>{loadTitle(r)}</span>
            <span className={styles.note}>
              {i === 0 ? topNote(r, results.length, target) : rowNote(r, results[0], target)}
            </span>
            <span className={styles.amount}>
              <RollingMoney value={r.profitPerDay} roll={animate}
                from={previous?.find((p) => p.label === r.label)?.profitPerDay} />
              <span className="visually-hidden"> a day</span>
            </span>
            {r.warnings.map((w) => (
              <span key={w.code} className={styles.warning}>
                {w.message}
              </span>
            ))}
          </button>
        </li>
      ))}
    </ol>
  );
}
