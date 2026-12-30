import { useLayoutEffect, useRef } from "react";
import { money } from "../lib/format.js";
import { canAnimate } from "../lib/motion.js";
import styles from "./RollingMoney.module.css";

const DIGITS = [..."0123456789"];
const digitsOf = (text) => text.replace(/\D/g, "");

/** A dollar amount whose digits roll from `from` to `value` when it appears with `roll` set. */
export default function RollingMoney({ value, from = null, roll = false }) {
  const ref = useRef(null);
  const text = money(value);

  useLayoutEffect(() => {
    if (!roll || !canAnimate()) return;
    const now = digitsOf(text);
    const before = digitsOf(from == null ? "" : money(from)).padStart(now.length, "0").slice(-now.length);
    ref.current.querySelectorAll("[data-reel]").forEach((reel, i) => {
      reel.animate([{ transform: shift(before[i]) }, { transform: shift(now[i]) }], {
        duration: 650 + i * 60,
        easing: "cubic-bezier(.2,.9,.25,1)",
      });
    });
  }, [text, from, roll]);

  return (
    <span className="num">
      <span className="visually-hidden">{text}</span>
      <span ref={ref} className={styles.roller} aria-hidden="true">
        {[...text].map((char, i) =>
          /\d/.test(char) ? (
            <span key={i} className={styles.window}>
              <span data-reel className={styles.reel} style={{ transform: shift(char) }}>
                {/* Drawn by CSS, so the page text has the amount only once. */}
                {DIGITS.map((d) => (
                  <span key={d} data-digit={d} />
                ))}
              </span>
            </span>
          ) : (
            <span key={i} data-digit={char} />
          ),
        )}
      </span>
    </span>
  );
}

function shift(digit) {
  return `translateY(${-10 * Number(digit)}%)`;
}
