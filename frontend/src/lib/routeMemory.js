import { fetchRoute } from "./api.js";

// TomTom's free plan has a monthly limit, so asking twice for the same road is a waste.
// Kept only in this open page, never saved. After 10 minutes we ask again, because traffic changes.
const KEEP_MS = 10 * 60 * 1000;
const remembered = new Map(); // key -> { at, answer }

/** key: the stops as JSON, "[[lat, lon], ...]". Two asks at once share one request. */
export function getRoute(key) {
  const old = remembered.get(key);
  if (old && Date.now() - old.at < KEEP_MS) return old.answer;

  const answer = fetchRoute(JSON.parse(key));
  const entry = { at: Date.now(), answer };
  remembered.set(key, entry);
  // A failure isn't remembered, so the next try really tries.
  answer.catch(() => remembered.get(key) === entry && remembered.delete(key));
  return answer;
}

export function forgetRoutes() {
  remembered.clear();
}
