// Lazy-loaded (see Results.jsx): Mapbox is only downloaded when there's a route to show.
// Colors, sizes and what's shown are in src/mapLook.js.
import { useEffect, useRef } from "react";
import { AttributionControl, Layer, Map, Marker, NavigationControl, Source, useMap } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import { canAnimate } from "../lib/motion.js";
import { mapToken } from "../lib/mapToken.js";
import { pathLengths, positionAt } from "../lib/roadPath.js";
import { MAP_LOOK } from "../mapLook.js";
import styles from "./RoadMap.module.css";

const WIDE = 900; // from here the cards sit on top of the map's left side
const CARDS_WIDTH = 420;
const ROUND = { "line-cap": "round", "line-join": "round" };

/**
 * A map you can move and zoom, with the road route on it. route comes from lib/useRoute.js.
 * onFail is called with "bad_token" or "no_map" when Mapbox can't start.
 */
export default function RoadMap({ route, onFail }) {
  function handleError({ error, target }) {
    if (error?.status === 401 || error?.status === 403) onFail("bad_token");
    else if (!target) onFail("no_map"); // it never started, e.g. no WebGL
  }

  const legs = route.legs.map((leg) => leg.points);
  const stops = [legs[0][0], ...legs.map((points) => points.at(-1))];
  const { route: line, traffic } = MAP_LOOK;

  return (
    <div className={styles.map} role="region" aria-label={`Truck route: ${route.names.join(" to ")}`}>
      <Map
        key={JSON.stringify([MAP_LOOK.style, MAP_LOOK.basemap])} // Mapbox reads these only at the start
        mapboxAccessToken={mapToken()}
        mapStyle={MAP_LOOK.style}
        config={{ basemap: MAP_LOOK.basemap }}
        initialViewState={{ bounds: boundsOf(legs.flat()), pitch: MAP_LOOK.tilt }}
        projection="mercator"
        cooperativeGestures // one finger (or the wheel) scrolls the page; two fingers move the map
        attributionControl={false}
        onError={handleError}
        logoPosition="bottom-right" // the cards would cover it on the left
      >
        <NavigationControl position="top-right" showCompass={false} />
        <AttributionControl key={route.attribution} customAttribution={`Route ${route.attribution}`} compact />
        {traffic.show && <Traffic look={traffic} />}
        <Source id="route" type="geojson" data={toGeoJSON(legs)}>
          {/* A light edge keeps the line readable on top of roads and traffic colors. */}
          <Layer id="route-edge" type="line" slot="middle" layout={ROUND}
            paint={{ "line-color": line.edgeColor, "line-width": line.edgeWidth }} />
          <Layer id="route-loaded" type="line" slot="middle" layout={ROUND} filter={["!", ["get", "empty"]]}
            paint={{ "line-color": line.color, "line-width": line.width }} />
          <Layer id="route-empty" type="line" slot="middle" layout={ROUND} filter={["get", "empty"]}
            paint={{ "line-color": line.color, "line-width": line.width, "line-dasharray": [0.1, 1.8] }} />
        </Source>
        {stops.map(([lat, lon], i) => (
          <Stop key={i} lat={lat} lon={lon} name={route.names[i]} place={i === stops.length - 1 ? "last" : i} />
        ))}
        <Truck path={legs.flat()} />
        <FitRoute path={legs.flat()} routeKey={route.key} />
      </Map>
    </div>
  );
}

/** Mapbox's live traffic. Roads that move freely aren't drawn, so only slow ones stand out. */
function Traffic({ look }) {
  return (
    <Source id="traffic" type="vector" url="mapbox://mapbox.mapbox-traffic-v1">
      <Layer
        id="traffic" type="line" source-layer="traffic" slot="middle" layout={ROUND}
        filter={["in", ["get", "congestion"], ["literal", ["moderate", "heavy", "severe"]]]}
        paint={{
          "line-width": look.width,
          "line-color": ["match", ["get", "congestion"], "moderate", look.moderate, "heavy", look.heavy, look.severe],
        }}
      />
    </Source>
  );
}

function Stop({ lat, lon, name, place }) {
  // The first two stops are often close together, so their names go on opposite sides.
  const side = place === "last" ? styles.right : place === 0 ? styles.above : styles.below;
  return (
    <Marker latitude={lat} longitude={lon}>
      <div className={styles.stop} style={{ borderColor: MAP_LOOK.route.color }}>
        <span className={`${styles.name} ${side}`}>{name}</span>
      </div>
    </Marker>
  );
}

/** Drives along the road once, then waits at the drop-off. */
function Truck({ path }) {
  const markerRef = useRef(null);
  const { color, size, driveSeconds } = MAP_LOOK.truck;
  const [lat, lon] = path.at(-1);
  const pathKey = JSON.stringify(path);

  useEffect(() => {
    const points = JSON.parse(pathKey);
    const lengths = pathLengths(points);
    const show = (share) => {
      const { at, angle } = positionAt(points, lengths, share);
      markerRef.current?.setLngLat([at[1], at[0]]).setRotation(angle);
    };
    if (!canAnimate()) {
      show(1);
      return;
    }
    show(0);
    let frame;
    const start = performance.now() + 1100; // after the map has moved
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, now - start) / (driveSeconds * 1000));
      show(t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [pathKey, driveSeconds]);

  return (
    <Marker ref={markerRef} latitude={lat} longitude={lon} rotationAlignment="map" pitchAlignment="map">
      {/* Seen from above, pointing right. */}
      <svg className={styles.truck} width={size} height={size} viewBox="-23 -23 46 46" aria-hidden="true">
        <circle r="23" fill={color} opacity=".18" />
        <rect x="-19" y="-6" width="25" height="12" rx="1.5" fill="#fff" stroke="#5d646e" strokeWidth="1.2" />
        <rect x="8" y="-5.5" width="10" height="11" rx="3" fill="#15181c" />
        <path d="M13.5-3.5v7" stroke="#cfd8e3" strokeWidth="2" />
      </svg>
    </Marker>
  );
}

/** Moves the map so the whole route shows beside (or above) the cards. */
function FitRoute({ path, routeKey }) {
  const { current: map } = useMap();
  const pathRef = useRef(path);
  useEffect(() => {
    pathRef.current = path;
  });
  useEffect(() => {
    if (!map) return;
    const wide = map.getContainer().clientWidth >= WIDE;
    // The right side leaves room for the drop-off's name.
    map.fitBounds(boundsOf(pathRef.current), {
      padding: wide ? { top: 96, bottom: 56, left: CARDS_WIDTH + 80, right: 170 } : { top: 96, bottom: 130, left: 48, right: 130 },
      maxZoom: 13,
      duration: canAnimate() ? 1000 : 0,
    });
  }, [map, routeKey]);
  return null;
}

function toGeoJSON(legs) {
  return {
    type: "FeatureCollection",
    features: legs.map((points, i) => ({
      type: "Feature",
      properties: { empty: legs.length === 2 && i === 0 },
      geometry: { type: "LineString", coordinates: points.map(([lat, lon]) => [lon, lat]) },
    })),
  };
}

/** [[west, south], [east, north]] */
function boundsOf(path) {
  const lats = path.map((p) => p[0]);
  const lons = path.map((p) => p[1]);
  return [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]];
}
