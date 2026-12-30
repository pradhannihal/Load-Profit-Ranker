import { useId } from "react";
import { BOX_COUNT } from "../lib/boxes.js";
import styles from "./TruckDrawing.module.css";

const ROWS = 4;
const WHEELS = [34, 62, 292, 320, 368];

/** Semi truck with a see-through trailer. The buttons under it do the same job as tapping a box. */
export default function TruckDrawing({ isLit, onPick }) {
  const cabFill = useId();
  return (
    <svg className={styles.truck} viewBox="0 0 400 118" aria-hidden="true">
      <defs>
        <linearGradient id={cabFill} x2="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#e3e6ea" />
        </linearGradient>
      </defs>
      <ellipse cx="200" cy="113" rx="196" ry="4" fill="#15181c" opacity=".07" />
      <path d="M40 92h332v5H40z" fill="#a9afb7" />

      {/* Trailer, filled from the back doors to the cab */}
      <rect x="2" y="3" width="284" height="87" rx="4" fill="#fff" stroke="#c9ced4" strokeWidth="1.5" />
      <path d="M2 86h284" stroke="#c9ced4" strokeWidth="3" />
      {Array.from({ length: BOX_COUNT }, (_, i) => {
        const column = Math.floor(i / ROWS);
        const x = 9 + column * 27.2;
        const y = 65.5 - (i % ROWS) * 19;
        return (
          <g key={i} className={`${styles.box} ${isLit(i) ? styles.lit : ""}`} onClick={() => onPick(i)}>
            <rect x={x} y={y} width="25.2" height="17.5" rx="2" style={{ transitionDelay: `${column * 18}ms` }} />
            <path d={`M${x + 12.6} ${y}v6`} />
          </g>
        );
      })}

      {/* Cab */}
      <path d="M296 24q0-8 8-8h34q5 0 7 5l9 27h29q9 1 11 10l3 15v18h-101z" fill={`url(#${cabFill})`} stroke="#c0c6cd" strokeWidth="1.5" />
      <path d="M324 24h13q3 0 4 3l7 21h-24z" fill="#cfd8e3" />
      <path d="M320 24v66M352 56v34" stroke="#d3d7dc" strokeWidth="1.3" />
      <path d="M326 60h8" stroke="#8b929b" strokeWidth="2" strokeLinecap="round" />
      <rect x="386" y="65" width="8" height="7" rx="2" fill="#fff" stroke="#c0c6cd" />
      <path d="M379 87h20v7h-20z" fill="#cdd2d8" />
      <path d="M291 12v78" stroke="#b4bac2" strokeWidth="3" strokeLinecap="round" />

      {WHEELS.map((x) => (
        <g key={x}>
          <circle cx={x} cy="101" r="12.5" fill="#3a3f46" />
          <circle cx={x} cy="101" r="6.5" fill="#dfe2e6" />
          <circle cx={x} cy="101" r="2" fill="#8b929b" />
        </g>
      ))}
    </svg>
  );
}
