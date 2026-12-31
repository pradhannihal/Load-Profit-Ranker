import { useEffect, useState } from "react";
import { fetchRoute } from "./api.js";

/**
 * The truck route through a list of towns (from lib/cities.js), or null when there's none to ask for.
 * Returns { status: "idle" | "loading" | "ok" | "error", route, error }.
 * While a new route loads, `route` is still the last one, so the map doesn't blink.
 */
export function useRoute(towns) {
  const key = towns ? JSON.stringify(towns.map((t) => [t.lonLat[1], t.lonLat[0]])) : "";
  const names = towns ? JSON.stringify(towns.map((t) => t.name)) : "";
  const [answer, setAnswer] = useState({ key: "", route: null, error: null });

  useEffect(() => {
    if (!key) return;
    let current = true;
    fetchRoute(JSON.parse(key))
      .then((data) => {
        if (current) setAnswer({ key, route: { ...data, key, names: JSON.parse(names) }, error: null });
      })
      .catch((e) => current && setAnswer({ key, route: null, error: e.code ?? "unreachable" }));
    return () => {
      current = false;
    };
  }, [key, names]);

  if (!key) return { status: "idle", route: null, error: null };
  if (answer.key !== key) return { status: "loading", route: answer.route, error: null };
  return { status: answer.error ? "error" : "ok", route: answer.route, error: answer.error };
}
