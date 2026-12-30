"""Truck routing: core/routing.py, local/tomtom.py and the /api/route and /api/tiles endpoints. No network."""

from datetime import UTC, datetime, timedelta

import pytest
import requests

from core.routing import RouteParseError, parse_route, route_params, simplify
from local.app import create_app
from local.tomtom import RouteUnavailable, TomTom

RICHMOND, CHESTER, ATLANTA = [37.55, -77.46], [37.35, -77.44], [33.75, -84.39]


def leg(meters, seconds, delay, points):
    return {
        "summary": {"lengthInMeters": meters, "travelTimeInSeconds": seconds, "trafficDelayInSeconds": delay},
        "points": [{"latitude": lat, "longitude": lon} for lat, lon in points],
    }


BODY = {"routes": [{"legs": [leg(24140, 1500, 60, [RICHMOND, CHESTER]), leg(852951, 30600, 720, [CHESTER, ATLANTA])]}]}


class FakeResponse:
    def __init__(self, body=None, status=200, content=b""):
        self.body, self.status_code, self.content = body, status, content

    def json(self):
        return self.body

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError("https://api.tomtom.com/?key=SECRET")


class FakeFetch:
    def __init__(self, response):
        self.response, self.calls = response, []

    def __call__(self, url, params, timeout):
        self.calls.append((url, params))
        if isinstance(self.response, Exception):
            raise self.response
        return self.response


def client(response, key="SECRET"):
    fetch = FakeFetch(response)
    return create_app(fuel_cache=object(), tomtom=TomTom(key, fetch=fetch)).test_client(), fetch


def test_parse_route_gives_miles_and_minutes_per_leg():
    empty, loaded = parse_route(BODY)
    assert empty.miles == pytest.approx(15, abs=0.01)
    assert loaded.miles == pytest.approx(530, abs=0.01)
    assert (loaded.minutes, loaded.traffic_delay_minutes) == (510, 12)


@pytest.mark.parametrize("body", [{}, {"routes": []}, {"routes": [{"legs": [{}]}]}, None])
def test_parse_route_rejects_junk(body):
    with pytest.raises(RouteParseError):
        parse_route(body)


def test_asks_for_a_truck_with_its_size_and_traffic():
    params = route_params("k")
    assert params["travelMode"] == "truck"
    assert params["traffic"] == "true"
    assert params["vehicleHeight"] == pytest.approx(13.5 * 0.3048, abs=0.01)
    assert params["vehicleWeight"] == pytest.approx(80_000 * 0.4536, abs=5)


def test_simplify_drops_points_on_a_straight_road_and_keeps_the_turns():
    straight = [(35 + i / 1000, -80.0) for i in range(100)]
    turn = [(35.099, -80 + i / 1000) for i in range(1, 100)]
    assert simplify(straight + turn) == [straight[0], straight[-1], turn[-1]]


def test_simplify_keeps_a_loop_that_ends_where_it_started():
    assert len(simplify([(35, -80), (35.1, -80), (35.1, -80.1), (35, -80)])) == 4


def test_route_endpoint():
    c, fetch = client(FakeResponse(BODY))
    resp = c.post("/api/route", json={"stops": [RICHMOND, CHESTER, ATLANTA]})
    assert resp.status_code == 200
    assert resp.json["legs"][1]["trafficDelayMinutes"] == 12
    assert resp.json["legs"][0]["points"][0] == RICHMOND
    assert "37.55000,-77.46000:37.35000,-77.44000:33.75000,-84.39000" in fetch.calls[0][0]


@pytest.mark.parametrize(
    "body",
    [None, {}, {"stops": [RICHMOND]}, {"stops": [RICHMOND] * 4}, {"stops": [RICHMOND, [100, 0]]},
     {"stops": [RICHMOND, ["37", "-77"]]}, {"stops": [RICHMOND, [float("nan"), 0]]}],
)  # fmt: skip
def test_bad_stops_never_reach_tomtom(body):
    c, fetch = client(FakeResponse(BODY))
    assert c.post("/api/route", json=body).status_code == 422
    assert fetch.calls == []


@pytest.mark.parametrize(
    ("response", "status", "code"),
    [
        (FakeResponse(status=400), 404, "no_route"),
        (FakeResponse(status=403), 502, "unreachable"),
        (FakeResponse({}), 502, "unreachable"),
        (requests.ConnectionError("key=SECRET"), 502, "unreachable"),
    ],
)
def test_failures_have_a_code_and_never_show_the_key(response, status, code, caplog):
    c, _ = client(response)
    resp = c.post("/api/route", json={"stops": [RICHMOND, ATLANTA]})
    assert (resp.status_code, resp.json) == (status, {"error": code})
    assert "SECRET" not in caplog.text


def test_without_a_key_nothing_is_called():
    c, fetch = client(FakeResponse(BODY), key=None)
    assert c.post("/api/route", json={"stops": [RICHMOND, ATLANTA]}).json == {"error": "no_key"}
    assert c.get("/api/tiles/map/5/8/12.png").status_code == 503
    assert fetch.calls == []


def test_same_route_is_kept_for_ten_minutes():
    clock = [datetime(2026, 12, 30, tzinfo=UTC)]
    fetch = FakeFetch(FakeResponse(BODY))
    tomtom = TomTom("k", fetch=fetch, now=lambda: clock[0])
    tomtom.route([RICHMOND, ATLANTA])
    tomtom.route([RICHMOND, ATLANTA])
    assert len(fetch.calls) == 1
    clock[0] += timedelta(minutes=11)
    tomtom.route([RICHMOND, ATLANTA])
    assert len(fetch.calls) == 2


def test_tiles_are_passed_through_without_the_key():
    c, _ = client(FakeResponse(content=b"png"))
    resp = c.get("/api/tiles/traffic/5/8/12.png")
    assert (resp.data, resp.mimetype) == (b"png", "image/png")
    assert c.get("/api/tiles/secret/5/8/12.png").status_code == 404
    with pytest.raises(RouteUnavailable):
        TomTom("k", fetch=FakeFetch(FakeResponse(status=500))).tile("map", 1, 1, 1)
