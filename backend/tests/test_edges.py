"""Edge cases the §6 worked example doesn't reach (docs/formula.md §4, §5).

Includes the fixes from the Dec 29 review: non-finite numbers, float noise in
"why it won", HOS/schedule ties, negative fixed costs, and compute_load guards.
"""

import math
from dataclasses import replace
from datetime import timedelta

import pytest

from core.config import DEFAULTS
from core.engine import compute_load, rank_loads, why_it_won
from core.models import LoadInput, TruckSettings
from core.validation import validate
from tests.conftest import AVAILABLE

DAYS = 0.0001
MONEY = 0.01


def errors_for(trip, truck, loads, config=DEFAULTS):
    errors, _ = validate(trip, truck, loads, config)
    return {(e.code, e.field): e.message for e in errors}


def warning_codes(trip, truck, loads):
    _, warnings = validate(trip, truck, loads, DEFAULTS)
    return [[w.code for w in per_load] for per_load in warnings]


def by_label(ranking):
    return {r.label: r for r in ranking.results}


NOT_FINITE = [math.nan, math.inf, -math.inf]


# --- #3: NaN and Infinity are errors, not silently ranked -------------------------------------


@pytest.mark.parametrize("value", NOT_FINITE)
@pytest.mark.parametrize("name", ["posted_rate", "loaded_miles", "deadhead_miles", "tolls", "dock_wait_hours"])
def test_load_numbers_must_be_finite(trip, truck, loads, name, value):
    bad = [replace(loads[0], **{name: value}), *loads[1:]]
    assert errors_for(trip, truck, bad)[("not_a_number", f"loads[0].{name}")] == "Must be a number."


@pytest.mark.parametrize("value", NOT_FINITE)
@pytest.mark.parametrize(
    "name",
    [
        "diesel_price",
        "monthly_fixed_costs",
        "mpg",
        "maintenance_cpm",
        "tires_cpm",
        "other_cpm",
        "payout_percent",
        "target_profit_per_day",
    ],
)
def test_settings_numbers_must_be_finite(trip, truck, loads, name, value):
    errors = errors_for(trip, replace(truck, **{name: value}), loads)
    assert ("not_a_number", f"truck_settings.{name}") in errors


@pytest.mark.parametrize("value", NOT_FINITE)
def test_cycle_hours_must_be_finite(trip, truck, loads, value):
    errors = errors_for(replace(trip, cycle_hours_remaining=value), truck, loads)
    assert ("not_a_number", "trip_context.cycle_hours_remaining") in errors


@pytest.mark.parametrize("value", NOT_FINITE)
@pytest.mark.parametrize(
    "name",
    [
        "avg_speed_mph",
        "max_drive_hours",
        "max_duty_hours",
        "max_cycle_hours",
        "restart_hours",
        "buffer_hours",
        "working_days_per_month",
        "default_dock_wait_hours",
    ],
)
def test_config_numbers_must_be_finite(trip, truck, loads, name, value):
    errors = errors_for(trip, truck, loads, replace(DEFAULTS, **{name: value}))
    assert ("not_a_number", f"config.{name}") in errors


def test_a_nan_load_is_never_the_winner(trip, truck, loads):
    ranking = rank_loads(trip, truck, [replace(loads[0], deadhead_miles=math.nan), *loads[1:]])
    assert ranking.errors
    assert ranking.winner is None
    assert ranking.results == ()


# --- #14: float noise is not a reason a load won -----------------------------------------------


def test_float_noise_is_not_listed_as_a_reason(trip, truck):
    # Both loads are limited by drive hours, so fixed cost per day is equal except for ~1e-14 noise.
    a = LoadInput("A", posted_rate=3908, loaded_miles=1220, deadhead_miles=52)
    b = LoadInput("B", posted_rate=2171, loaded_miles=820, deadhead_miles=227)
    ranking = rank_loads(trip, truck, [a, b])
    assert ranking.winner == "A"
    assert [w.line for w in ranking.why_it_won] == ["gross_revenue"]


def test_reasons_under_half_a_cent_a_day_are_dropped(trip, truck, loads):
    # A reason has to show as at least $0.01/day.
    results = by_label(rank_loads(trip, truck, loads))
    for w in why_it_won(results["A"], results["B"], top=5):
        assert w.advantage_per_day >= 0.005


# --- #22: a tie between HOS days and schedule days is "schedule" -------------------------------


def test_tie_between_hos_and_schedule_days_is_schedule(trip, whole, loads):
    # Whole days: A needs 2 HOS days (1.2357 rounded up) and delivers 2 days out.
    a = replace(loads[0], delivery_date=AVAILABLE + timedelta(days=2))
    r = compute_load(trip, whole, a)
    assert r.hos_days == 2
    assert r.schedule_days == 2
    assert r.days_used == 2
    assert r.days_bound_by == "schedule"


# --- #15: $0 fixed costs still blocks; negative gets its own message ---------------------------


def test_negative_fixed_costs_have_their_own_message(trip, truck, loads):
    errors = errors_for(trip, replace(truck, monthly_fixed_costs=-100), loads)
    assert errors == {
        ("negative", "truck_settings.monthly_fixed_costs"): "Monthly fixed costs can't be negative.",
    }


def test_zero_fixed_costs_still_count_as_missing(trip, truck, loads):
    errors = errors_for(trip, replace(truck, monthly_fixed_costs=0), loads)
    assert ("fixed_costs_missing", "truck_settings.monthly_fixed_costs") in errors


# --- #24: compute_load refuses inputs that didn't pass validation ------------------------------


def test_compute_load_rejects_missing_fixed_costs(trip, truck, loads):
    with pytest.raises(ValueError, match="monthly fixed costs"):
        compute_load(trip, replace(truck, monthly_fixed_costs=None), loads[0])


def test_compute_load_rejects_zero_loaded_miles(trip, truck, loads):
    with pytest.raises(ValueError, match="Loaded miles must be more than 0"):
        compute_load(trip, truck, replace(loads[0], loaded_miles=0))


# --- §5 validation: values that must be rejected -----------------------------------------------


@pytest.mark.parametrize("name", ["mpg", "diesel_price"])
def test_negative_mpg_and_diesel_are_errors(trip, truck, loads, name):
    assert ("must_be_positive", f"truck_settings.{name}") in errors_for(trip, replace(truck, **{name: -1}), loads)


# --- §5 validation: boundary values that must be accepted --------------------------------------


@pytest.mark.parametrize(
    "truck_change",
    [{"payout_percent": 1}, {"payout_percent": 100}, {"target_profit_per_day": 0}],
)
def test_settings_boundaries_are_accepted(trip, truck, loads, truck_change):
    assert errors_for(trip, replace(truck, **truck_change), loads) == {}


@pytest.mark.parametrize("hours", [0, 70])
def test_cycle_hours_boundaries_are_accepted(trip, truck, loads, hours):
    assert errors_for(replace(trip, cycle_hours_remaining=hours), truck, loads) == {}


@pytest.mark.parametrize(
    "load_change",
    [
        {"delivery_date": AVAILABLE},
        {"pickup_date": AVAILABLE + timedelta(days=1), "delivery_date": AVAILABLE + timedelta(days=1)},
        {"deadhead_miles": 0},
    ],
)
def test_load_boundaries_are_accepted(trip, truck, loads, load_change):
    assert errors_for(trip, truck, [replace(loads[0], **load_change), *loads[1:]]) == {}


# --- §5 pickup warning -------------------------------------------------------------------------


def test_pickup_exactly_one_days_drive_away_has_no_warning(trip, truck, loads):
    # 550 mi / 50 mph = 11 h = maxDriveHours × (0 + 1). The rule is ">", so no warning.
    load = replace(loads[0], deadhead_miles=550, pickup_date=AVAILABLE)
    assert warning_codes(trip, truck, [load]) == [[]]


def test_pickup_just_over_one_days_drive_has_a_warning(trip, truck, loads):
    load = replace(loads[0], deadhead_miles=551, pickup_date=AVAILABLE)
    assert warning_codes(trip, truck, [load]) == [["pickup_at_risk"]]


def test_same_day_pickup_with_short_deadhead_has_no_warning(trip, truck, loads):
    load = replace(loads[0], pickup_date=AVAILABLE)
    assert warning_codes(trip, truck, [load]) == [[]]


def test_pickup_before_available_has_a_warning(trip, truck, loads):
    load = replace(loads[0], pickup_date=AVAILABLE - timedelta(days=1), delivery_date=None)
    assert warning_codes(trip, truck, [load]) == [["pickup_at_risk"]]


# --- §4 step 2: HOS time and the cycle check ---------------------------------------------------


def test_duty_hours_equal_to_cycle_left_need_no_restart(trip, truck, loads):
    # A's duty hours are 17.3; the rule is ">", so exactly 17.3 left is enough.
    r = compute_load(replace(trip, cycle_hours_remaining=17.3), truck, loads[0])
    assert r.duty_hours == pytest.approx(17.3)
    assert r.restart_needed is False


def test_zero_cycle_hours_needs_a_restart(trip, truck, loads):
    r = compute_load(replace(trip, cycle_hours_remaining=0), truck, loads[0])
    assert r.restart_needed is True
    assert r.restart_days == pytest.approx(34 / 24)
    assert r.hos_days == pytest.approx(1.2357 + 34 / 24, abs=DAYS)


def test_duty_hours_can_be_the_limit(trip, truck):
    # 100 mi = 2 h driving, but a 20 h dock wait makes 24 h on duty: 24/14 beats 2/11.
    load = LoadInput("A", posted_rate=1000, loaded_miles=100, deadhead_miles=0, dock_wait_hours=20)
    r = compute_load(trip, truck, load)
    assert r.hos_days == pytest.approx(24 / 14, abs=DAYS)


def test_a_very_long_load_gets_only_one_restart(trip, truck):
    # 5,000 mi = 100 h driving with 1 cycle hour left: still one 34-hr restart (§7b).
    load = LoadInput("A", posted_rate=20000, loaded_miles=5000, deadhead_miles=0)
    r = compute_load(replace(trip, cycle_hours_remaining=1), truck, load)
    assert r.restart_days == pytest.approx(34 / 24)
    assert r.hos_days == pytest.approx(100 / 11 + 34 / 24, abs=DAYS)


# --- §4 steps 3-4: schedule time ---------------------------------------------------------------


def test_no_delivery_date_means_zero_schedule_days(trip, truck, loads):
    r = compute_load(trip, truck, replace(loads[0], delivery_date=None))
    assert r.schedule_days == 0
    assert r.days_bound_by == "hos"
    assert r.days_used == pytest.approx(1.2357, abs=DAYS)


def test_whole_mode_can_be_schedule_bound(trip, whole, loads):
    r = compute_load(trip, whole, replace(loads[0], delivery_date=AVAILABLE + timedelta(days=4)))
    assert r.hos_days == 2
    assert r.days_used == 4
    assert r.days_bound_by == "schedule"


# --- §4 step 6: per-mile costs -----------------------------------------------------------------


def test_other_cpm_adds_to_per_mile_cost(trip, truck, loads):
    r = compute_load(trip, replace(truck, other_cpm=0.10), loads[0])
    assert r.lines.per_mile_cost == pytest.approx(665 * (0.215 + 0.05 + 0.10), abs=MONEY)


def test_changed_tires_and_maintenance_change_per_mile_cost(trip, truck, loads):
    r = compute_load(trip, replace(truck, maintenance_cpm=0.30, tires_cpm=0.10), loads[0])
    assert r.lines.per_mile_cost == pytest.approx(665 * 0.40, abs=MONEY)


def test_missing_tolls_count_as_zero(trip, truck):
    load = LoadInput("A", posted_rate=2400, loaded_miles=650, deadhead_miles=15)
    assert compute_load(trip, truck, load).lines.tolls == 0


# --- §4 steps 8-9: target and losses -----------------------------------------------------------

# Round numbers so the money is exact: $1/mi fuel (5 mpg × $5), $1/mi wear, $100/day fixed,
# and whole days so every short load is 1 day.
EXACT = TruckSettings(
    diesel_price=5,
    monthly_fixed_costs=3000,
    mpg=5,
    maintenance_cpm=0.5,
    tires_cpm=0.5,
    days_rounding_mode="whole",
)


def exact_load(label, rate, miles):
    return LoadInput(label, posted_rate=rate, loaded_miles=miles, deadhead_miles=0, dock_wait_hours=0)


def test_profit_exactly_at_target_meets_it(trip):
    r = compute_load(trip, replace(EXACT, target_profit_per_day=200), exact_load("A", 500, 100))
    assert r.profit_per_day == 200
    assert r.meets_target is True


def test_breaking_even_does_not_lose_money(trip):
    r = compute_load(trip, EXACT, exact_load("A", 300, 100))
    assert r.net_profit == 0
    assert r.loses_money is False


# --- §4 step 11: ranking -----------------------------------------------------------------------


def test_profit_per_mile_breaks_a_tie_for_second_place(trip):
    # X and Y both make $200 in 1 day. X does it in 100 mi ($2/mi), Y in 200 mi ($1/mi).
    w = exact_load("W", 2000, 100)
    y = exact_load("Y", 700, 200)
    x = exact_load("X", 500, 100)
    ranking = rank_loads(trip, EXACT, [w, y, x])
    results = by_label(ranking)
    assert results["X"].profit_per_day == results["Y"].profit_per_day == 200
    assert [r.label for r in ranking.results] == ["W", "X", "Y"]


# --- §4 step 12: why it won --------------------------------------------------------------------


def test_why_it_won_divides_each_load_by_its_own_days(trip, truck, loads):
    # The runner-up is held up by its delivery date (5 days), so its lines are spread over 5 days.
    a, b = loads[0], replace(loads[1], delivery_date=AVAILABLE + timedelta(days=5))
    ranking = rank_loads(trip, truck, [a, b])
    results = by_label(ranking)
    assert results["B"].days_bound_by == "schedule"
    for w in ranking.why_it_won:
        assert w.winner_per_day == pytest.approx(getattr(results["A"].lines, w.line) / results["A"].days_used)
        assert w.runner_up_per_day == pytest.approx(getattr(results["B"].lines, w.line) / 5)
