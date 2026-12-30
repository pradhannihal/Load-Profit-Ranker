// US towns for the city boxes and the map. The list is big, so it's downloaded only when needed.
let request;

/** Resolves to [{ name: "Atlanta, GA", lonLat, city, state }], biggest city first. */
export function loadCities() {
  request ??= import("../data/cities.json").then(
    (file) => file.default.map(toCity),
    (error) => {
      request = undefined; // let the next try download it again
      throw error;
    },
  );
  return request;
}

export function toCity([city, state, lon, lat]) {
  return { name: `${city}, ${state}`, lonLat: [lon, lat], city: simplify(city), state: state.toLowerCase() };
}

/** "Saint Louis, MO" and "st. louis mo" both become "st louis mo". */
function simplify(text) {
  return text
    .toLowerCase()
    .replace(/[.']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^saint /, "st ")
    .replace(/^fort /, "ft ")
    .replace(/^mount /, "mt ");
}

/** The town a typed text means, or null. Without a state, the biggest town with that name. */
export function findCity(cities, text) {
  const key = simplify(text ?? "");
  if (!key) return null;
  return cities.find((c) => `${c.city} ${c.state}` === key) ?? cities.find((c) => c.city === key) ?? null;
}

export function suggestCities(cities, text, limit = 6) {
  const key = simplify(text ?? "");
  if (key.length < 2) return [];
  const names = new Set();
  for (const c of cities) {
    if (`${c.city} ${c.state}`.startsWith(key)) names.add(c.name);
    if (names.size === limit) break;
  }
  return [...names];
}
