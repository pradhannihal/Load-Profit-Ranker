import { useId } from "react";
import EstimateBadge from "./EstimateBadge.jsx";
import styles from "./Field.module.css";

/**
 * Labeled input with an inline error. kind: "number" | "text" | "date".
 * Numbers use type="text" + inputMode="decimal": iPhones show the number pad,
 * and the value isn't silently mangled the way type="number" can be.
 * suggestions: values the browser offers while typing.
 * row: label on the left, value on the right (Settings).
 */
export default function Field({
  label,
  value,
  onChange,
  kind = "number",
  unit,
  placeholder,
  error,
  hint,
  estimate = false,
  row = false,
  className,
  suggestions,
  onFocus,
  onBlur,
}) {
  const id = useId();
  const errorId = `${id}-err`;
  const hintId = `${id}-hint`;
  const showHint = hint && !estimate;
  const describedBy = [error && errorId, showHint && hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={[styles.field, row && styles.row, className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {unit && <span> ({unit})</span>}
      </label>
      <input
        id={id}
        type={kind === "date" ? "date" : "text"}
        inputMode={kind === "number" ? "decimal" : undefined}
        autoComplete="off"
        className={kind === "number" ? "num" : undefined}
        value={value ?? ""}
        placeholder={placeholder}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        list={suggestions ? `${id}-list` : undefined}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
      />
      {suggestions && (
        <datalist id={`${id}-list`}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      {estimate && !error && (
        <p className={styles.hint}>
          <EstimateBadge />
        </p>
      )}
      {/* The hint stays with an error: it often says what to enter. */}
      {showHint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
