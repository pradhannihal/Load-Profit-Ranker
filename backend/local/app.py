"""Local dev API (Flask). Thin adapter: HTTP <-> handlers/mapping.py <-> core/.

Run from backend/:  flask --app local.app run --port 5001 --debug   (Flask finds create_app())
Port 5001 because macOS uses 5000 for AirPlay; vite.config.js proxies /api there.
The Vite dev server proxies /api to this port, so the phone only needs Vite.
"""

import os
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, Response, jsonify, request

from core.engine import rank_loads
from core.regions import REGIONS, is_known_region
from handlers.mapping import parse_rank_request, parse_stops, ranking_to_json, to_json
from local.fuel_cache import FuelCache
from local.tomtom import TILE_URLS, RouteUnavailable, TomTom

BACKEND_DIR = Path(__file__).resolve().parent.parent


ROUTE_ERROR_STATUS = {"no_key": 503, "no_route": 404, "unreachable": 502}


def create_app(fuel_cache: FuelCache | None = None, tomtom: TomTom | None = None) -> Flask:
    load_dotenv(BACKEND_DIR / ".env")
    if tomtom is None:
        tomtom = TomTom(os.environ.get("TOMTOM_API_KEY"))
    if fuel_cache is None:
        fuel_cache = FuelCache(BACKEND_DIR / ".cache" / "fuel.json", os.environ.get("EIA_API_KEY"))

    app = Flask(__name__)
    app.json.sort_keys = False

    @app.get("/api/regions")
    def regions():
        return jsonify([{"code": code, "name": name} for code, name in REGIONS.items()])

    @app.get("/api/fuel")
    def fuel():
        region = request.args.get("region", "R1Z")
        if not is_known_region(region):
            return jsonify({"errors": [{"code": "invalid", "field": "region", "message": "Unknown region"}]}), 422
        return jsonify(fuel_cache.get(region))

    @app.post("/api/rank")
    def rank():
        parsed, errors = parse_rank_request(request.get_json(silent=True), fuel_cache.cached_price)
        if errors:
            return jsonify({"errors": to_json(errors)}), 422
        ranking = rank_loads(parsed.trip, parsed.truck, parsed.loads, parsed.config)
        status = 422 if ranking.errors else 200
        return jsonify(ranking_to_json(ranking, parsed)), status

    @app.errorhandler(RouteUnavailable)
    def route_unavailable(e: RouteUnavailable):
        return jsonify({"error": e.code}), ROUTE_ERROR_STATUS[e.code]

    @app.post("/api/route")
    def route():
        stops = parse_stops(request.get_json(silent=True))
        if stops is None:
            return jsonify({"error": "bad_stops"}), 422
        return jsonify({"legs": to_json(tomtom.route(stops)), "attribution": tomtom.attribution})

    @app.get("/api/tiles/<layer>/<int:z>/<int:x>/<int:y>.png")
    def tile(layer: str, z: int, x: int, y: int):
        if layer not in TILE_URLS:
            return jsonify({"error": "unknown_layer"}), 404
        max_age = 86400 if layer == "map" else 120
        headers = {"Cache-Control": f"private, max-age={max_age}"}
        return Response(tomtom.tile(layer, z, x, y), mimetype="image/png", headers=headers)

    return app
