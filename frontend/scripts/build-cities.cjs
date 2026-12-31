// Builds src/data/cities.json: US towns with 1,000+ people, biggest first, as [name, state, lon, lat].
// Only needed again if the list should be refreshed:
//   npm install --no-save all-the-cities && node scripts/build-cities.cjs
// Data: GeoNames (geonames.org), CC BY 4.0.
const fs = require("node:fs");
const path = require("node:path");
const all = require("all-the-cities");

// Alaska and Hawaii aren't on the map (it shows the lower 48).
const SKIP_STATES = new Set(["AK", "HI"]);
// Two small places with a wrong, huge population in GeoNames, and a second entry for Lexington.
const SKIP_TOWNS = new Set(["Ironville, KY", "Meads, KY", "Lexington-Fayette, KY"]);
const RENAME = { "New York City": "New York", "Washington, D.C.": "Washington" };

const cities = all
  // PPLX is a neighborhood inside a city.
  .filter((c) => c.country === "US" && c.population >= 1000 && c.featureCode !== "PPLX")
  .filter((c) => !SKIP_STATES.has(c.adminCode) && !SKIP_TOWNS.has(`${c.name}, ${c.adminCode}`))
  .sort((a, b) => b.population - a.population)
  .map((c) => [
    RENAME[c.name] ?? c.name,
    c.adminCode,
    ...c.loc.coordinates.map((n) => Number(n.toFixed(2))),
  ]);
fs.writeFileSync(path.join(__dirname, "../src/data/cities.json"), JSON.stringify(cities) + "\n");
