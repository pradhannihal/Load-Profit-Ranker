"""Truck routes from TomTom's Calculate Route API. Pure: no network, no clock.

Docs: https://docs.tomtom.com/routing-api/documentation/tomtom-maps/calculate-route
"""

from dataclasses import dataclass

METERS_PER_MILE = 1609.344
Point = tuple[float, float]  # (lat, lon)

# A loaded 5-axle semi with a 53 ft trailer at the federal limits (13'6" tall, 80,000 lb).
# Meters are rounded down: 4.12 is just over 13'6", so TomTom would avoid roads posted at exactly 13'6".
# TomTom uses these to stay off low bridges, weight-limited roads and roads closed to trucks.
TRUCK = {
    "travelMode": "truck",
    "vehicleCommercial": "true",
    "vehicleHeight": 4.11,  # meters, 13'6"
    "vehicleWidth": 2.59,  # 8'6"
    "vehicleLength": 22,
    "vehicleWeight": 36287,  # kilograms
    "vehicleNumberOfAxles": 5,
}


class RouteParseError(ValueError):
    """The response didn't contain a usable route."""


@dataclass(frozen=True)
class RouteLeg:
    miles: float
    minutes: float  # includes the traffic delay
    traffic_delay_minutes: float
    points: list[Point]


def route_path(stops: list[Point]) -> str:
    """'37.55,-77.46:33.75,-84.39', the way TomTom wants the stops in the URL."""
    return ":".join(f"{lat:.5f},{lon:.5f}" for lat, lon in stops)


def route_params(api_key: str) -> dict:
    return {"key": api_key, "traffic": "true", "routeType": "fastest", "computeTravelTimeFor": "all", **TRUCK}


def parse_route(body: dict) -> list[RouteLeg]:
    """One leg between each pair of stops."""
    try:
        return [
            RouteLeg(
                miles=leg["summary"]["lengthInMeters"] / METERS_PER_MILE,
                minutes=leg["summary"]["travelTimeInSeconds"] / 60,
                traffic_delay_minutes=leg["summary"].get("trafficDelayInSeconds", 0) / 60,
                points=simplify([(p["latitude"], p["longitude"]) for p in leg["points"]]),
            )
            for leg in body["routes"][0]["legs"]
        ]
    except (KeyError, IndexError, TypeError) as e:
        raise RouteParseError("No usable route in the TomTom response") from e


def simplify(points: list[Point], tolerance: float = 0.0003) -> list[Point]:
    """Drop points that are within about 30 m of a straight line (Douglas-Peucker).

    A 1,400-mile route has tens of thousands of points; the phone doesn't need them all.
    """
    if len(points) < 3:
        return points
    keep = {0, len(points) - 1}
    todo = [(0, len(points) - 1)]
    while todo:
        first, last = todo.pop()
        farthest, distance = first, 0.0
        for i in range(first + 1, last):
            d = _distance_to_line(points[i], points[first], points[last])
            if d > distance:
                farthest, distance = i, d
        if distance > tolerance:
            keep.add(farthest)
            todo += [(first, farthest), (farthest, last)]
    return [points[i] for i in sorted(keep)]


def _distance_to_line(p: Point, a: Point, b: Point) -> float:
    dy, dx = b[0] - a[0], b[1] - a[1]
    length_sq = dy * dy + dx * dx
    # Where p falls along a-b, kept between the two ends.
    t = max(0.0, min(1.0, ((p[0] - a[0]) * dy + (p[1] - a[1]) * dx) / length_sq)) if length_sq else 0.0
    return ((p[0] - a[0] - t * dy) ** 2 + (p[1] - a[1] - t * dx) ** 2) ** 0.5
