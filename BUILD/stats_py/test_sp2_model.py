"""SP2《樣本與校準》單元測試。"""
from fractions import Fraction as F
import math
import pytest

from sp2_model import (
    CHECK_PAGE,
    OSCAR_LOG,
    TRAVEL_WEEKS,
    apply_lr,
    base_rate_grid,
    build_truth_dict,
    calibration_row_stats,
    sample_ci_summary,
    verify_oscar_log_consistency,
)


def test_oscar_log_40_rows_consistent() -> None:
    verify_oscar_log_consistency()
    assert len(OSCAR_LOG) == 40


def test_baseline_grid_matches_sp2_canon() -> None:
    g = base_rate_grid(7, F(93, 100), F(2, 1000))
    assert g["tp"] == F(651, 100)
    assert g["fp"] == F(6986, 1000)
    assert g["list_len"] == F(13496, 1000)
    assert math.isclose(float(g["ppv"]), 0.48236514522821576, rel_tol=0, abs_tol=1e-12)
    assert math.isclose(float(g["enrich"]), 241.18257261410788, rel_tol=0, abs_tol=1e-12)


def test_whatif_and_swapped_trap() -> None:
    g20 = base_rate_grid(20)
    assert math.isclose(float(g20["ppv"]), 0.7277, abs_tol=5e-5)
    g1 = base_rate_grid(7, F(93, 100), F(1, 100))
    assert math.isclose(float(g1["ppv"]), 0.1571, abs_tol=5e-5)
    g80 = base_rate_grid(7, F(80, 100), F(2, 1000))
    assert math.isclose(float(g80["ppv"]), 0.4449, abs_tol=5e-5)
    g0 = base_rate_grid(0)
    assert g0["list_len"] == F(7, 1) and g0["ppv"] == F(0, 1) and g0["enrich"] is None
    trap = base_rate_grid(7, F(2, 1000), F(93, 100))
    assert math.isclose(float(trap["fp"]), 3248.49, abs_tol=1e-9)


def test_12_week_means_and_ci() -> None:
    tw = sample_ci_summary([r["travelers"] for r in TRAVEL_WEEKS])
    ls = sample_ci_summary([r["list_size"] for r in TRAVEL_WEEKS])
    assert tw["mean"] == 3500.0
    assert ls["mean"] == 13.5
    assert ls["ci95_lo"] < 13.5 < ls["ci95_hi"]
    assert math.isclose(ls["ci95_lo"], 12.186654, abs_tol=1e-5)
    assert math.isclose(ls["ci95_hi"], 14.813346, abs_tol=1e-5)


def test_calibration_lr_and_ci() -> None:
    stats = {r.key: calibration_row_stats(r) for r in CHECK_PAGE}
    assert stats["lying"]["lr_pos"] == 4.0
    assert stats["nervous"]["lr_pos"] == 1.5
    assert stats["gut"]["lr_pos"] == 1.0
    # 僅「說謊」之 95% 信賴區間全程大於 1
    assert stats["lying"]["ci95_lo"] > 1.0
    assert stats["nervous"]["ci95_lo"] < 1.0 < stats["nervous"]["ci95_hi"]
    assert stats["gut"]["ci95_lo"] < 1.0 < stats["gut"]["ci95_hi"]
    # 事前 30% 套用說謊後之點估與區間
    assert math.isclose(stats["lying"]["p030_point"], 0.631579, abs_tol=1e-5)
    assert stats["lying"]["p030_ci_lo"] > 0.30
    assert math.isclose(apply_lr(1 / 3, 2.0), 0.5)


def test_invalid_inputs_raise() -> None:
    with pytest.raises(ValueError):
        base_rate_grid(-1)
    with pytest.raises(ValueError):
        base_rate_grid(4000)


def test_truth_dict_complete() -> None:
    d = build_truth_dict()
    assert d["chapter"] == "CH2"
    assert len(d["oscar_log"]) == 40
    assert len(d["calibration"]) == 3
