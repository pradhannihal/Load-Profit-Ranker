// Map math, kept apart from the drawing so it can be tested.
// Map units come from us-atlas "albers" files: the whole US is 975 x 610.
import { geoAlbersUsa } from "d3-geo";

export const US_SIZE = [975, 610];
const projection = geoAlbersUsa().scale(1300).translate([487.5, 305]);
const MAX_ZOOM = 9; // so a 20-mile hop still shows the area around it

/** [lon, lat] -> [x, y] in map units, or null outside the US. */
export const project = (lonLat) => projection(lonLat);

/** A gentle curve between two points, bending north. */
export function arcBetween(a, b) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const side = dx >= 0 ? 1 : -1;
  return { a, b, c: [(a[0] + b[0]) / 2 + dy * 0.14 * side, (a[1] + b[1]) / 2 - dx * 0.14 * side] };
}

export function pointOn({ a, b, c }, t) {
  return [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * (1 - t) * t * c[i] + t ** 2 * b[i]);
}

export const arcPath = ({ a, b, c }) => `M${a}Q${c} ${b}`;

/** Zoom and shift that fit the points in a box. pad: [top, right, bottom, left] in pixels. */
export function fitView(points, [width, height], [top, right, bottom, left]) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = Math.max(40, width - left - right);
  const h = Math.max(40, height - top - bottom);
  const k = Math.min(w / (x1 - x0 || 1), h / (y1 - y0 || 1), MAX_ZOOM);
  return { k, x: left + w / 2 - (k * (x0 + x1)) / 2, y: top + h / 2 - (k * (y0 + y1)) / 2 };
}

export const toScreen = ({ k, x, y }, [px, py]) => [px * k + x, py * k + y];

const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const around = ([x, y], r) => [x - r, y - r, x + r, y + r];

/**
 * Puts each label right beside its town: right, left, above, then below.
 * stops: [{ name, at, gap }] always get a dot; towns: [{ name, at }] show only where there's clear space.
 * line: screen points along the route. area: [x0, y0, x1, y1] that labels must stay inside.
 */
export function placeLabels({ stops, towns, line, area, maxTowns }) {
  const taken = stops.map((s) => around(s.at, s.gap - 4));
  const route = line.map((p) => around(p, 4));
  const place = (name, [x, y], size, gap, avoid, slide) => {
    const w = name.length * size * 0.56;
    const middle = slide ? Math.max(area[0] + 3, Math.min(area[2] - 3 - w, x - w / 2)) : x - w / 2;
    for (const [lx, ly] of [[x + gap, y + 5], [x - gap - w, y + 5], [middle, y - gap - 2], [middle, y + gap + 13]]) {
      const box = [lx - 3, ly - size, lx + w + 3, ly + 5];
      const inside = box[0] >= area[0] && box[1] >= area[1] && box[2] <= area[2] && box[3] <= area[3];
      if (inside && !avoid.some((t) => overlaps(box, t))) {
        taken.push(box);
        return [lx, ly];
      }
    }
    return null;
  };

  const placedStops = stops.map((s) => ({
    ...s,
    // Better to cross the route line than to leave a stop without a name.
    label: place(s.name, s.at, 16, s.gap, [...taken, ...route], true) ?? place(s.name, s.at, 16, s.gap, taken, true),
  }));
  const placedTowns = [];
  for (const t of towns) {
    if (placedTowns.length >= maxTowns) break;
    const dot = around(t.at, 5);
    if ([...taken, ...route].some((b) => overlaps(dot, b))) continue;
    const label = place(t.name, t.at, 13, 9, [...taken, ...route], false);
    if (!label) continue;
    taken.push(dot);
    placedTowns.push({ ...t, label });
  }
  return { stops: placedStops, towns: placedTowns };
}
