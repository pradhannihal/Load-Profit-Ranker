import truckPhoto from "../assets/truck.webp";
import { BOX_COUNT } from "../lib/boxes.js";
import styles from "./TruckDrawing.module.css";

// Where the empty trailer side sits in the photo, in the units of the viewBox below.
const ROWS = 3;
const COLUMNS = BOX_COUNT / ROWS;
const TRAILER = { x: 858, y: 50, boxWidth: 168.8, boxHeight: 96.7 };
const GAP = 3;

/** Photo of a semi with the load's pay as boxes on its trailer. The buttons under it do the same job as tapping a box. */
export default function TruckDrawing({ isLit, labelFor, onPick }) {
  return (
    <svg className={styles.truck} viewBox="0 0 2638 615" aria-hidden="true">
      <image href={truckPhoto} width="2638" height="615" />
      {Array.from({ length: BOX_COUNT }, (_, i) => {
        // Filled from the back doors (right) to the cab (left), top to bottom.
        const column = COLUMNS - 1 - Math.floor(i / ROWS);
        const x = TRAILER.x + column * TRAILER.boxWidth;
        const y = TRAILER.y + (i % ROWS) * TRAILER.boxHeight;
        return (
          <g key={i} className={`${styles.box} ${isLit(i) ? styles.lit : ""}`} onClick={() => onPick(i)}>
            <rect x={x + GAP} y={y + GAP} width={TRAILER.boxWidth - 2 * GAP} height={TRAILER.boxHeight - 2 * GAP} rx="7" />
            <text x={x + 16} y={y + 35}>{labelFor(i)}</text>
            <circle cx={x + TRAILER.boxWidth - 20} cy={y + 22} r="6" />
          </g>
        );
      })}
    </svg>
  );
}
