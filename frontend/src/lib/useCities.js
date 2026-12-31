import { useEffect, useState } from "react";
import { loadCities } from "./cities.js";

/** The city list once it's downloaded; null before that, while not needed, or when offline. */
export function useCities(needed) {
  const [cities, setCities] = useState(null);
  useEffect(() => {
    if (!needed || cities) return;
    let current = true;
    loadCities()
      .then((list) => current && setCities(list))
      .catch(() => {}); // the map and suggestions are extras; ranking works without them
    return () => {
      current = false;
    };
  }, [needed, cities]);
  return cities;
}
