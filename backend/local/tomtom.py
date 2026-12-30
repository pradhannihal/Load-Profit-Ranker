"""TomTom calls for the local API: truck routes and map pictures (tiles).

The browser never talks to TomTom, so the API key stays on this computer.
"""

import logging
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

import requests

from core.routing import Point, RouteLeg, RouteParseError, parse_route, route_params, route_path

log = logging.getLogger(__name__)

ROUTE_URL = "https://api.tomtom.com/routing/1/calculateRoute/{path}/json"
TILE_URLS = {
    "map": "https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png",
    "traffic": "https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png",
}
KEEP_ROUTE_FOR = timedelta(minutes=10)  # traffic changes, so not longer
MAX_KEPT = 50


class RouteUnavailable(Exception):
    """code: "no_key" | "no_route" | "unreachable"."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


class TomTom:
    attribution = "© TomTom"

    def __init__(
        self,
        api_key: str | None,
        fetch: Callable[..., requests.Response] = requests.get,
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
    ):
        self.api_key = api_key
        self.fetch = fetch
        self.now = now
        self._routes: dict[str, tuple[datetime, list[RouteLeg]]] = {}

    def route(self, stops: list[Point]) -> list[RouteLeg]:
        if not self.api_key:
            raise RouteUnavailable("no_key")
        path = route_path(stops)
        kept = self._routes.get(path)
        if kept and self.now() - kept[0] < KEEP_ROUTE_FOR:
            return kept[1]
        try:
            resp = self.fetch(ROUTE_URL.format(path=path), params=route_params(self.api_key), timeout=20)
            if resp.status_code == 400:  # e.g. NO_ROUTE_FOUND: no road there is open to this truck
                raise RouteUnavailable("no_route")
            resp.raise_for_status()
            legs = parse_route(resp.json())
        except (requests.RequestException, RouteParseError, ValueError) as e:
            # Never log the request URL: it contains the API key.
            log.warning("TomTom route failed: %s", type(e).__name__)
            raise RouteUnavailable("unreachable") from None
        if len(self._routes) >= MAX_KEPT:
            self._routes.pop(next(iter(self._routes)))
        self._routes[path] = (self.now(), legs)
        return legs

    def tile(self, layer: str, z: int, x: int, y: int) -> bytes:
        if not self.api_key:
            raise RouteUnavailable("no_key")
        params = {"key": self.api_key, "tileSize": 512}
        try:
            resp = self.fetch(TILE_URLS[layer].format(z=z, x=x, y=y), params=params, timeout=10)
            resp.raise_for_status()
        except requests.RequestException as e:
            log.warning("TomTom tile failed: %s", type(e).__name__)
            raise RouteUnavailable("unreachable") from None
        return resp.content
