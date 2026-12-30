// Where the truck is along the road. Points are [lat, lon].

/** Distance from the start to each point (any unit; only shares of the total matter). */
export function pathLengths(path) {
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    const [dy, dx] = step(path[i - 1], path[i]);
    lengths.push(lengths[i - 1] + Math.hypot(dx, dy));
  }
  return lengths;
}

/** share: 0 at the start, 1 at the end. angle: degrees to turn a truck that points right. */
export function positionAt(path, lengths, share) {
  const distance = share * lengths.at(-1);
  let i = lengths.findIndex((d) => d >= distance && d > 0);
  if (i < 1) i = path.length - 1; // no length at all: pickup and drop-off are the same spot
  const [a, b] = [path[i - 1] ?? path[0], path[i]];
  const t = (distance - (lengths[i - 1] ?? 0)) / (lengths[i] - (lengths[i - 1] ?? 0) || 1);
  const [dy, dx] = step(a, b);
  return {
    at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
    angle: (Math.atan2(-dy, dx) * 180) / Math.PI,
  };
}

/** A degree of longitude is shorter than a degree of latitude, except at the equator. */
function step(a, b) {
  return [b[0] - a[0], (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180)];
}
