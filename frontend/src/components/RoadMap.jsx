// Lazy-loaded (see Results.jsx): Leaflet is only downloaded when there's a route to show.
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { canAnimate } from "../lib/motion.js";
import { pathLengths, positionAt } from "../lib/roadPath.js";
import styles from "./RoadMap.module.css";

const WIDE = 900; // from here the cards sit on top of the map's left side
const CARDS_WIDTH = 420;
const DRIVE_MS = 5000;
const ACCENT = "#2457ff";
const TILE = { tileSize: 512, zoomOffset: -1, minZoom: 3, maxZoom: 18 };

/** A map you can move and zoom, with the road route on it. route comes from lib/useRoute.js. */
export default function RoadMap({ route }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    const map = L.map(boxRef.current, {
      zoomControl: false,
      scrollWheelZoom: false, // the wheel scrolls the page; use the buttons or a pinch to zoom
      dragging: !L.Browser.mobile, // on a phone one finger scrolls the page, two fingers move the map
      touchZoom: true,
      zoomSnap: 0.25,
    });
    if (!L.Browser.mobile) L.control.zoom({ position: "topright" }).addTo(map); // phones pinch or double-tap
    map.attributionControl.setPrefix(false);
    map.setView([38, -95], 4);
    L.tileLayer("/api/tiles/map/{z}/{x}/{y}.png", { ...TILE, className: styles.tiles }).addTo(map);
    L.tileLayer("/api/tiles/traffic/{z}/{x}/{y}.png", { ...TILE, opacity: 0.55 }).addTo(map);
    mapRef.current = map;
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => map.invalidateSize());
    observer?.observe(boxRef.current);
    return () => {
      observer?.disconnect();
      map.remove();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const legs = route.legs.map((leg) => leg.points);
    const path = legs.flat();
    const layers = L.featureGroup().addTo(map);

    // A white edge keeps the line readable on top of roads and traffic colors.
    legs.forEach((points, i) => {
      const empty = legs.length === 2 && i === 0;
      L.polyline(points, { color: "#fff", weight: 9, interactive: false }).addTo(layers);
      L.polyline(points, { color: ACCENT, weight: 5, dashArray: empty ? "1 9" : null, interactive: false }).addTo(layers);
    });
    const stops = [legs[0][0], ...legs.map((points) => points.at(-1))];
    stops.forEach((at, i) => {
      const last = i === stops.length - 1;
      L.circleMarker(at, { radius: 7, color: ACCENT, weight: 4, fillColor: "#fff", fillOpacity: 1, interactive: false })
        .bindTooltip(document.createTextNode(route.names[i]), {
          permanent: true,
          // The first two stops are often close together, so their names go on opposite sides.
          direction: last ? "right" : i === 0 ? "top" : "bottom",
          offset: last ? [20, 0] : i === 0 ? [0, -8] : [0, 8],
          className: styles.name,
        })
        .addTo(layers);
    });

    const width = map.getSize().x;
    const left = width >= WIDE ? CARDS_WIDTH : 0;
    map.flyToBounds(L.latLngBounds(path), {
      paddingTopLeft: [left + 48, 96],
      paddingBottomRight: [width >= WIDE ? 90 : 64, left ? 56 : 84],
      maxZoom: 13,
      duration: 1,
      animate: canAnimate(),
    });
    map.attributionControl.addAttribution(route.attribution);

    const icon = L.divIcon({ className: "", iconSize: [0, 0], html: TRUCK });
    const truck = L.marker(path.at(-1), { icon, interactive: false, keyboard: false }).addTo(layers);
    const lengths = pathLengths(path);
    const show = (share) => {
      const { at, angle } = positionAt(path, lengths, share);
      truck.setLatLng(at);
      truck.getElement().firstChild.style.transform = `rotate(${angle}deg)`;
    };
    show(1);
    let frame = 0;
    if (canAnimate()) {
      const start = performance.now() + 1100; // after the map has moved
      const tick = (now) => {
        const t = Math.min(1, Math.max(0, now - start) / DRIVE_MS);
        show(t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      layers.remove();
      map.attributionControl.removeAttribution(route.attribution);
    };
  }, [route]);

  return <div ref={boxRef} className={styles.map} role="region" aria-label={`Truck route: ${route.names.join(" to ")}`} />;
}

// Seen from above, pointing right.
const TRUCK = `<svg class="${styles.truck}" width="46" height="46" viewBox="-23 -23 46 46" aria-hidden="true">
  <circle r="23" fill="${ACCENT}" opacity=".18"/>
  <rect x="-19" y="-6" width="25" height="12" rx="1.5" fill="#fff" stroke="#5d646e" stroke-width="1.2"/>
  <rect x="8" y="-5.5" width="10" height="11" rx="3" fill="#15181c"/>
  <path d="M13.5-3.5v7" stroke="#cfd8e3" stroke-width="2"/>
</svg>`;
