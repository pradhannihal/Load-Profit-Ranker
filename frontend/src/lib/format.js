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

/** "Load A – CH Robinson" on cards; { short: true } gives "A – CH Robinson" for chart axes. */
export function loadName(r, { short = false } = {}) {
  const base = short ? r.label : `Load ${r.label}`;
  return r.nickname ? `${base} – ${r.nickname}` : base;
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
