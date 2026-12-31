"""TomTom calls for the local API: truck routes with live traffic.

The browser never talks to TomTom, so the API key stays on this computer.
"""

import logging
from collections.abc import Callable

import requests

from core.routing import Point, RouteLeg, RouteParseError, parse_route, route_params, route_path

log = logging.getLogger(__name__)

ROUTE_URL = "https://api.tomtom.com/routing/1/calculateRoute/{path}/json"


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
    ):
        self.api_key = api_key
        self.fetch = fetch

    def route(self, stops: list[Point]) -> list[RouteLeg]:
        """Asks TomTom every time: their terms (11.4) don't allow keeping routes on a server."""
        if not self.api_key:
            raise RouteUnavailable("no_key")
        path = route_path(stops)
        try:
            resp = self.fetch(ROUTE_URL.format(path=path), params=route_params(self.api_key), timeout=20)
            if resp.status_code == 400:  # e.g. NO_ROUTE_FOUND: no road there is open to this truck
                raise RouteUnavailable("no_route")
            resp.raise_for_status()
            return parse_route(resp.json())
        except (requests.RequestException, RouteParseError, ValueError) as e:
            # Never log the request URL: it contains the API key.
            log.warning("TomTom route failed: %s", type(e).__name__)
            raise RouteUnavailable("unreachable") from None
