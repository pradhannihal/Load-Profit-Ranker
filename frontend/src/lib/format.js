const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** $1,104.70 (always cents, per Nihal's choice). */
export function money(n) {
  return n == null || Number.isNaN(n) ? "—" : usd.format(n);
}

export function perMile(n) {
  return `${money(n)}/mi`;
}

/** 1.23571 -> 1.24 */
export function dayCount(n) {
  return Math.round(n * 100) / 100;
}

export function days(n) {
  const v = dayCount(n);
  return `${v} ${v === 1 ? "day" : "days"}`;
}

/** The name Dad typed, or "Load A" if he left it blank. */
export function loadTitle(r) {
  return r.nickname || `Load ${r.label}`;
}

/** "A – CH Robinson" for chart axes, where the letter matches the breakdown table. */
export function loadAxisName(r) {
  return r.nickname ? `${r.label} – ${r.nickname}` : r.label;
}

export function miles(n) {
  return `${Math.round(n).toLocaleString("en-US")} mi`;
}

export function shortDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function daysBetween(fromIso, toIso) {
  const a = new Date(`${fromIso}T00:00:00`);
  const b = new Date(`${toIso}T00:00:00`);
  return Math.round((b - a) / 86400000);
}

/** 545 -> "9 h 5 min" */
export function driveTime(minutes) {
  const total = Math.round(minutes);
  const [h, min] = [Math.floor(total / 60), total % 60];
  return [h && `${h} h`, (min || !h) && `${min} min`].filter(Boolean).join(" ");
}
