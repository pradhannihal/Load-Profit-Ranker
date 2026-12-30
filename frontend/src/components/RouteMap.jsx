// Lazy-loaded (see Results.jsx): the state outlines are only downloaded when there's a route to show.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { geoPath } from "d3-geo";
import { feature } from "topojson-client";
import us from "us-atlas/states-albers-10m.json";
import { canAnimate } from "../lib/motion.js";
import { US_SIZE, arcBetween, arcPath, fitView, placeLabels, pointOn, project, toScreen } from "../lib/routeMap.js";
import styles from "./RouteMap.module.css";

const drawState = geoPath(); // the file is already flattened to map units
const STATES = feature(us, us.objects.states).features
  .filter((f) => !["02", "15"].includes(f.id)) // Alaska and Hawaii: insets would look like islands off Texas
  .map((f) => ({ id: f.id, d: drawState(f) }));
const WIDE = 900; // from here the cards sit on top of the map's left side
const CARDS_WIDTH = 424;
const BIG_TOWNS = 150;
const BOROUGH = /^(Brooklyn|Queens|Manhattan|The Bronx|Staten Island|Jamaica|East Flatbush), NY$/; // "New York" is enough

/** route: { from, pickup, dropoff } from lib/cities.js; from can be null. A null route shows the whole US. */
export default function RouteMap({ route, cities }) {
  const boxRef = useRef(null);
  const [size, setSize] = useState(null);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setSize([width, height]);
    });
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);

  const stops = useMemo(() => stopsOf(route), [route]);
  const view = useMemo(() => {
    if (!size) return null;
    const left = size[0] >= WIDE ? CARDS_WIDTH : 0;
    if (!stops.length) return fitView([[0, 0], US_SIZE], size, [56, 12, 36, left + 12]);
    const legs = legsOf(stops);
    const points = [...stops.map((s) => s.at), ...legs.map((leg) => pointOn(leg, 0.5))];
    return fitView(points, size, left ? [80, 100, 80, left + 80] : [44, 56, 66, 56]);
  }, [size, stops]);

  const label = route
    ? `Map: ${route.from ? `${route.from.name} to pickup in ` : ""}${route.pickup.name}, then ${route.dropoff.name}`
    : "Map of the United States";

  return (
    <div ref={boxRef} className={styles.map}>
      {view && (
        <svg width={size[0]} height={size[1]} role="img" aria-label={label}>
          <g className={styles.states} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
            {STATES.map((s) => (
              <path key={s.id} d={s.d} />
            ))}
          </g>
          {/* A new key restarts the fade-in and the drive when another load is picked. */}
          {stops.length > 0 && (
            <Route key={stops.map((s) => s.name).join("|")} stops={stops} view={view} size={size} cities={cities} />
          )}
        </svg>
      )}
    </div>
  );
}

/** The route's stops in order, in map units. Leaves out an empty leg that starts at the pickup. */
function stopsOf(route) {
  if (!route) return [];
  const start = route.from && route.from.name !== route.pickup.name ? [route.from] : [];
  return [...start, route.pickup, route.dropoff].map((c) => ({ name: c.name, at: project(c.lonLat) }));
}

const legsOf = (stops) => stops.slice(1).map((s, i) => arcBetween(stops[i].at, s.at));
const lengthOf = ({ a, b }) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** n+1 points along all legs, spaced by distance, in screen pixels. */
function pointsAlong(legs, view, n) {
  const total = legs.reduce((sum, leg) => sum + lengthOf(leg), 0);
  if (!total) return [toScreen(view, legs[0].a)];
  return Array.from({ length: n + 1 }, (_, i) => {
    let distance = (total * i) / n;
    let leg = legs[0];
    for (leg of legs) {
      if (distance <= lengthOf(leg)) break;
      if (leg !== legs.at(-1)) distance -= lengthOf(leg);
    }
    return toScreen(view, pointOn(leg, Math.min(1, distance / (lengthOf(leg) || 1))));
  });
}

function Route({ stops, view, size, cities }) {
  const truckRef = useRef(null);
  const { legs, line, marks } = useMemo(() => {
    const wide = size[0] >= WIDE;
    const legs = legsOf(stops);
    const line = pointsAlong(legs, view, 80);
    const area = [wide ? CARDS_WIDTH : 6, 4, size[0] - 6, size[1] - (wide ? 8 : 32)];
    const names = new Set(stops.map((s) => s.name));
    const towns = cities.slice(0, BIG_TOWNS).filter((c) => !names.has(c.name) && !BOROUGH.test(c.name));
    const marks = placeLabels({
      // Drop-off first: it matters most. Its label leaves room for the truck parked there.
      stops: [...stops].reverse().map((s, i) => ({ name: s.name, at: toScreen(view, s.at), gap: i === 0 ? 27 : 13 })),
      towns: towns.map((c) => ({ name: c.name.split(",")[0], at: toScreen(view, project(c.lonLat)) })),
      line,
      area,
      maxTowns: wide ? 30 : 6,
    });
    return { legs, line, marks };
  }, [stops, view, size, cities]);

  const frames = line.map(([x, y], i) => {
    const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const angle = (Math.atan2(after[1] - before[1], after[0] - before[0]) * 180) / Math.PI;
    return `translate(${x}px, ${y}px) rotate(${angle}deg)`;
  });
  // Drive the route once, when it first appears. Resizing just moves the parked truck.
  const drive = useRef(frames);
  useLayoutEffect(() => {
    if (!canAnimate() || drive.current.length < 2) return;
    const animation = truckRef.current.animate(
      drive.current.map((transform) => ({ transform })),
      { duration: 2400, delay: 700, easing: "ease-in-out", fill: "backwards" },
    );
    return () => animation.cancel();
  }, []);

  return (
    <g className={styles.route}>
      {legs.map((leg, i) => {
        const onScreen = { a: toScreen(view, leg.a), b: toScreen(view, leg.b), c: toScreen(view, leg.c) };
        const empty = legs.length === 2 && i === 0;
        return <path key={i} className={empty ? styles.empty : styles.loaded} d={arcPath(onScreen)} />;
      })}
      {marks.towns.map((t) => (
        <g key={`${t.name}${t.at}`} className={styles.town}>
          <circle cx={t.at[0]} cy={t.at[1]} r="3" />
          <text x={t.label[0]} y={t.label[1]}>
            {t.name}
          </text>
        </g>
      ))}
      {marks.stops.map((s, i) => (
        <g key={i} className={styles.stop}>
          <circle cx={s.at[0]} cy={s.at[1]} r="7" />
          {s.label && (
            <text x={s.label[0]} y={s.label[1]}>
              {s.name}
            </text>
          )}
        </g>
      ))}
      <g ref={truckRef} style={{ transform: frames.at(-1) }}>
        <circle r="23" fill="#2457ff" opacity=".14" />
        <rect x="-19" y="-6" width="25" height="12" rx="1.5" fill="#fff" stroke="#7b838d" strokeWidth="1.2" />
        <rect x="8" y="-5.5" width="10" height="11" rx="3" fill="#3a3f46" />
        <path d="M13.5-3.5v7" stroke="#cfd8e3" strokeWidth="2" />
      </g>
    </g>
  );
}
