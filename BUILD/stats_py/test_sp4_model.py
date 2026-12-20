"""SP4《兩位阿爾托博士》／CH4 Python 參考模型單元測試。

執行：python -m pytest BUILD/stats_py/test_sp4_model.py -q
"""
import math

import pytest

import sp4_model as m


@pytest.fixture(scope="module")
def rows():
    return m.kestrel_validation()


@pytest.fixture(scope="module")
def ks(rows):
    return m.kestrel_summary(rows)


@pytest.fixture(scope="module")
def ship():
    return m.ship_tables()


# ---------------------------------------------------------------- 1. 紅隼驗證集（S1–S6）
def test_kestrel_600_rows_seed(rows):
    assert len(rows) == 600
    assert sum(r["label"] for r in rows) == 300
    assert m.SEED == 20261121
    assert rows[247]["kestrel_score"] == 0.995
    assert rows[54]["kestrel_score"] == 0.992
    assert rows[335]["kestrel_score"] == 0.016
    assert rows[93]["kestrel_score"] == 0.978 and rows[93]["gv7_n"] == 3


def test_kestrel_auc_and_confusion(ks):
    assert ks["auc"] == pytest.approx(0.9728944, abs=1e-6)
    c5, c8 = ks["cm05"], ks["cm08"]
    assert (c5["TP"], c5["FP"], c5["FN"], c5["TN"]) == (279, 0, 21, 300)
    assert (c8["TP"], c8["FP"]) == (271, 0)
    assert c5["sens"] == pytest.approx(0.930) and c8["sens"] == pytest.approx(0.90333333, abs=1e-6)


def test_kestrel_cliff_and_gv0(ks):
    cl = ks["cliff"]
    assert (cl["rank_hi"], cl["score_hi"], cl["row_hi"]) == (279, 0.613, 282)
    assert (cl["rank_lo"], cl["score_lo"], cl["row_lo"]) == (280, 0.136, 427)
    assert cl["gap"] == pytest.approx(0.477)
    assert ks["n_gv0_pos"] == 21
    assert ks["auc_gv0_vs_neg"] < 0.7  # 拿掉 GV7 後只剩擲硬幣附近


def test_kestrel_calibration_and_brier(ks):
    cal = ks["calibration"]
    assert sum(c["n"] for c in cal) == 600
    assert [c["n"] for c in cal[2:6]] == [0, 0, 0, 0]  # 0.2–0.6 中段空洞
    assert ks["brier"] == pytest.approx(0.03469, abs=1e-5)


def test_kestrel_roc_key_points(ks):
    key = {p["thr"]: p for p in ks["roc_key"]}
    assert key[0.613]["fpr"] == 0.0 and key[0.613]["tpr"] == pytest.approx(0.93)
    assert key[0.005]["fpr"] == 1.0 and key[0.005]["tpr"] == 1.0


def test_r6_capture_scan(rows):
    full = m.capture_scan(rows, 600)
    assert full["mid_cnt"] == 0 and full["max_gap"] == pytest.approx(0.477)
    part = m.capture_scan(rows, 200)
    assert part["mid_cnt"] == 0 and part["max_gap"] < 0.01  # 只抓到頭段時看不見斷崖


# ---------------------------------------------------------------- 2. N37 夜車（R2）
def test_r2_lund_forecast():
    r2 = m.r2_values()
    assert r2["d_bar"] == pytest.approx(-8.6667, abs=1e-4)
    assert r2["sd_lib"] == pytest.approx(6.5064, abs=1e-4)
    assert r2["p_2205"] == pytest.approx(0.6011, abs=1e-4)
    assert m.hhmmss((r2["lib_mean"] - 21 * 60) * 60) == "22:03:20"


def test_train_table_matches_r2():
    tt = m.train_tables()["forecasts"]
    assert tt["lund_trend"]["p2205"] == pytest.approx(m.r2_values()["p_2205"], abs=1e-15)
    assert tt["central_known"]["sd_lib"] == 3.0
    assert tt["lund_model"]["p2205"] == pytest.approx(0.3035, abs=1e-4)


# ---------------------------------------------------------------- 3. 保險情境（R1／R3）
def test_r1_rule_of_three():
    r1 = m.r1_values()
    assert r1["p_upper"] == pytest.approx(0.009936, abs=1e-6)
    assert r1["n_need"] == 1497


def test_r3_insurance():
    r3 = m.r3_values()
    assert r3["diff_fn"] == pytest.approx(162.0)
    assert r3["max_fp"] == pytest.approx(148.296, abs=1e-3)
    assert r3["ppv_claim"] == pytest.approx(0.700, abs=1e-3)
    assert r3["ppv_worst"] == pytest.approx(0.3199, abs=1e-4)
    assert r3["breakeven_fpr"] == pytest.approx(0.01085, abs=1e-5)


# ---------------------------------------------------------------- 4. 子午線號 HMM
def test_ship_graph():
    assert len(m.NODES) == 39 and len(m.EDGES) == 61
    assert m.TM.sum(axis=1) == pytest.approx([1.0] * 39)
    assert m.TM[m.IDX["6PA"], m.IDX["6PM"]] == pytest.approx(0.4348, abs=1e-4)
    assert m.TM[m.IDX["6PA"], m.IDX["6CA"]] == pytest.approx(0.1304, abs=1e-4)


def test_ship_p1_p2(ship):
    assert ship["P1"]["staff"]["total"] == pytest.approx(0.139, abs=1e-3)
    assert ship["P1"]["public"]["total"] == pytest.approx(0.499, abs=1e-3)
    assert ship["P1"]["ring_6PM"] == pytest.approx(0.899, abs=1e-3)
    assert ship["P2"]["down"]["total"] == pytest.approx(0.149, abs=1e-3)
    assert ship["P2"]["up"]["total"] == pytest.approx(0.153, abs=1e-3)
    assert ship["P2"]["glove_6PA"] == pytest.approx(0.824, abs=1e-3)


def test_ship_p3_p4(ship):
    p3, p4 = ship["P3"], ship["P4"]
    assert p3["casino"]["total"] == pytest.approx(0.234, abs=0.005)
    assert p3["alley"]["total"] == pytest.approx(0.080, abs=0.005)
    assert p3["casino_cam"]["total"] == pytest.approx(0.372, abs=0.005)
    assert p3["alley_cam"]["total"] == pytest.approx(0.152, abs=0.005)
    assert p4["supply"]["total"] == pytest.approx(0.049, abs=0.02)
    assert p4["gangway"]["total"] == pytest.approx(0.288, abs=0.02)
    assert p4["pilot"]["total"] == pytest.approx(0.419, abs=0.025)
    assert p4["supply"]["total"] < p4["gangway"]["total"] < p4["pilot"]["total"]


# ---------------------------------------------------------------- 5. 20 秒斷訊（R4）
def test_dropout_bayes():
    d = m.drop_posterior(m.DROP_SETS["default"])
    assert d[0] == pytest.approx(0.8926, abs=1e-4)
    nb = m.drop_posterior(m.DROP_SETS["noise_batt"])
    assert nb[0] == pytest.approx(0.9911, abs=1e-4)
    assert m.drop_posterior(m.DROP_SETS["ripple_only"]) == pytest.approx(m.DROP_PRIOR)
    assert sum(m.drop_posterior(m.DROP_SETS["all"])) == pytest.approx(1.0)


# ---------------------------------------------------------------- 6. 港區對數常態與開合橋（R5）
def test_r5_lognormal():
    r5 = m.r5_values()
    assert r5["p_dry"] == pytest.approx(0.000383, abs=1e-6)
    assert r5["p_rain"] == pytest.approx(0.3106, abs=1e-4)
    assert r5["p_rain_lower"] == pytest.approx(0.689, abs=1e-3)
    assert m.plnorm(0.0, 0.0, 1.0) == 0.0 and m.plnorm(-1.0, 0.0, 1.0, lower=False) == 1.0


def test_bridge_integral():
    rain = m.bridge_calc(25.8, True)
    dry = m.bridge_calc(25.8, False)
    assert rain["p_open"] == pytest.approx(0.310, abs=1e-3)
    assert rain["e_wait"] == pytest.approx(5.58, abs=0.02)
    assert rain["p_scrape"] == pytest.approx(0.156, abs=1e-3)
    assert dry["p_open"] == pytest.approx(0.0004, abs=1e-4)
    late = m.bridge_calc(27.0, True)
    assert late["p_after30"] == pytest.approx(0.960, abs=1e-3)
    assert late["p_open"] == pytest.approx(0.952, abs=3e-3)


def test_race_probabilities():
    r = m.race_tables()
    assert r["d5_bell"] == pytest.approx(0.348, abs=1e-3)
    assert r["d5_bell_cam"] == pytest.approx(0.238, abs=1e-3)
    assert r["d6_uphill"] == pytest.approx(0.039, abs=1e-3)
    assert r["d3_detour_north"] == pytest.approx(0.1752, abs=1e-4)
    assert r["d3_detour_mixed"] == pytest.approx(0.445, abs=1e-3)


def test_harbor_fixed_reference_line():
    r = m.harbor_run(2.5)
    assert m.hhmmss((r["t_gate"] - 0) * 60 + 3600) == "22:29:48"
    assert m.hhmmss(r["t_L"] * 60 + 3600) == "22:38:18"
    assert m.hhmmss(r["board"] * 60 + 3600) == "22:38:48"
    assert m.hhmmss(r["A_plat"] * 60 + 3600) == "22:41:06"
    assert m.hhmmss(r["B_plat"] * 60 + 3600) == "22:42:36"
    assert r["damage"] == 1 and r["B_lost"] and r["bridge"] == "scrape"


def test_harbor_fixed_branches():
    b = m.harbor_branches()
    assert m.hhmmss(b["d3_detour"]["board"] * 60 + 3600) == "22:39:28"
    assert m.hhmmss(b["d4_street"]["board"] * 60 + 3600) == "22:39:37"
    assert m.hhmmss(b["d5_bell"]["board"] * 60 + 3600) == "22:39:31"
    assert m.hhmmss(b["d2_go"]["board"] * 60 + 3600) == "22:36:48"
    assert b["d6_canal"]["damage"] == 2
    assert m.hhmmss(b["d6_canal"]["A_plat"] * 60 + 3600) == "22:41:54"
    assert b["g0_1.5"]["damage"] == 2


def test_harbor_mc_small_reproducible():
    a = m.harbor_mc(2000, seed=7)
    b = m.harbor_mc(2000, seed=7)
    assert a == b
    assert 0.85 < a["on_time"] <= 1.0
    assert 0.3 < a["clean"] < 0.55


def test_conditional_mc_dot_shape():
    rng_seed = m.SEED + 10 * 1 + 0
    import numpy as np
    prov = m.LiveProvider(np.random.default_rng(rng_seed), m.DECISION_FIXED["D1"])
    r = m.harbor_run(2.5, {"d1": "quay"}, prov, truncate=True)
    assert set(("board", "damage", "clean")).issubset(r)


# ---------------------------------------------------------------- 7. SP4A 狀態機 V01–V13
V_EXPECT = {
    # name: (open, S_open, H, capture, rows, wrap, margin)
    "V01": ("21:44:00", 4, 228, "FULL", 600, "21:50:00", 2),
    "V02": ("21:32:00", 23, 171, "FULL", 600, "21:38:00", 2),
    "V03": ("21:44:00", 39, 123, "FULL", 600, "21:50:00", 2),
    "V04": ("21:44:00", 83, 30, "PARTIAL", 200, "21:50:00", 2),
    "V05": ("21:50:00", 4, 228, "FULL", 600, "21:56:00", 0),
    "V06": ("21:48:00", 9, 213, "FULL", 600, "21:54:00", 1),
    "V07": ("21:44:00", 27, 149, "FULL", 600, "21:50:00", 2),
    "V08": ("21:44:00", 27, 40, "PARTIAL", 266, "21:50:00", 2),
    "V08b": ("21:44:00", 27, 159, "FULL", 600, "21:50:00", 2),
    "V09": ("21:44:00", 63, 51, "PARTIAL", 340, "21:50:00", 2),
    "V10": ("21:40:00", 9, 213, "FULL", 600, "21:46:00", 2),
    "V11": ("21:53:00", 19, 183, "FULL", 600, "21:56:00", 0),
    "V12": ("21:56:45", 19, 183, "PARTIAL", 500, "21:59:45", 0),
    "V13": ("21:44:00", 4, 228, "FULL", 600, "21:53:00", 1),
}


@pytest.mark.parametrize("name", sorted(V_EXPECT))
def test_sp4a_v_cases(name):
    r = m.run_case(name)
    o, s, h, cap, n, wrap, mg = V_EXPECT[name]
    assert (r["open"], r["S_open"], r["H"], r["capture"], r["rows"], r["wrap"], r["margin"]) == (o, s, h, cap, n, wrap, mg)


# 第二輪場四「最晚離開照線走」：(自然講完, 離席, 原因, 撤離餘裕, 計幾窗)
L_EXPECT = {
    "L01": ("21:50:00", "21:47:48", "line", 2, 7),
    "L02": ("21:56:00", "21:53:48", "line", 1, 7),
    "L03": ("21:56:00", "21:53:48", "line", 1, 7),
    "L04": ("21:53:00", "21:50:00", "line", 2, 6),
    "L05": ("21:53:00", "21:52:00", "line", 1, 7),
    "L06": ("21:54:00", "21:54:00", "done", 1, 7),
    "L07": ("21:54:00", "21:52:00", "line", 1, 7),
    "L08": ("21:56:00", "21:56:00", "done", 0, 7),
    "L09": ("21:59:45", "21:59:45", "done", 0, 7),
    "L10": ("21:47:00", "21:47:00", "done", 2, 6),
    "L11": ("21:38:00", "21:38:00", "done", 2, 7),
    "L12": ("21:56:00", "21:56:00", "done", 0, 7),
}


@pytest.mark.parametrize("name", sorted(L_EXPECT))
def test_sp4a_departure_line(name):
    r = m.run_case(name)
    assert (r["wrap"], r["depart"], r["depart_by"], r["margin"], r["windows"]) == L_EXPECT[name]


def test_sp4a_no_line_keeps_old_algorithm():
    for k in m.SP4A_CASES:
        if not k.startswith("L"):
            r = m.run_case(k)
            assert r["depart"] == r["wrap"] and r["depart_by"] == "done"


def test_sp4a_line_only_moves_departure():
    """同一組輸入加上那條線：擷取、開表時間不變；離席只會提早；夫人的問題沒被跳過時 S、D、E 也不變"""
    base = {"L01": "V01", "L02": "V05", "L03": "V05", "L04": "V13", "L05": "V13", "L06": "V06", "L07": "V06", "L08": "V11", "L09": "V12", "L12": "V05"}
    for k, v in base.items():
        a, b = m.run_case(v), m.run_case(k)
        for key in ("open", "H", "capture", "rows", "cap_sec", "S_open", "D_open", "E_open", "wrap"):
            assert a[key] == b[key], (k, key)
        assert b["depart_sec"] <= a["depart_sec"]
        if b["windows"] == 7:
            assert (a["S"], a["D"], a["E"], a["precise"], a["wrong"]) == (b["S"], b["D"], b["E"], b["precise"], b["wrong"]), k


def test_sp4a_v_side_values():
    assert m.run_case("V01")["D"] == 30 and m.run_case("V01")["E"] == 5
    assert m.run_case("V04")["E_open"] == 0
    assert m.run_case("V07")["D_open"] == 66
    assert m.run_case("V08b")["D"] == 76
    assert m.run_case("V13")["D"] == 20
    assert m.run_case("V05")["D"] == 15


# ---------------------------------------------------------------- 8. 支配策略 D01–D05
def test_d01_d02_hedge_costs_time():
    d1, d2 = m.run_case("D01"), m.run_case("D02")
    assert (d1["open"], d1["S_open"], d1["H"], d1["margin"], d1["precise"]) == ("21:48:00", 33, 141, 1, 4)
    assert (d2["S_open"], d2["H"], d2["precise"]) == (25, 165, 5)
    assert m.run_case("V01")["margin"] > d1["margin"]


def test_d03_hard_and_soft_both_lose_to_precise():
    a, b = m.run_case("D03a"), m.run_case("D03b")
    assert (a["S_open"], a["E_open"]) == (20, 5)
    assert (b["S_open"], b["E_open"]) == (28, 3)
    assert a["capture"] == b["capture"] == "FULL" and a["margin"] == b["margin"] == 2
    assert m.run_case("V01")["H"] > a["H"] > b["H"]


def test_d04_all_wrong_is_dominated():
    d = m.run_case("D04")
    assert (d["S_open"], d["H"], d["capture"], d["rows"], d["margin"], d["precise"]) == (75, 30, "PARTIAL", 200, 1, 0)


def test_d05_bookwall_exit():
    assert [m.run_case(k)["margin"] for k in ("D05_bookwall", "D05_left", "D05_timeout")] == [2, 1, 1]


def test_grade_chips_shapes():
    assert m.grade_chips("B1", 1, 1, 1) == "precise"
    assert m.grade_chips("B1", 1, 1, 2) == "hard"
    assert m.grade_chips("B1", 1, 1, 3) == "soft"
    assert m.grade_chips("B1", 3, 1, 1) == "wrong"
    assert m.grade_chips("B4", 1, 1, 1) == "half"  # 主張與數字錯配
    assert m.grade_chips("B4", 1, 2, 1) == "precise"
    assert m.grade_chips("B10", 1, 1, 2) == "precise" and m.grade_chips("B10", 1, 1, 3) == "hard"


def test_habit_hidden_counts():
    h = m.habit()
    assert (h["nW"], h["nS"], h["nD"]) == (6, 5, 4)
    assert 0 <= h["W"] <= 6 and 0 <= h["S"] <= 5 and 0 <= h["D"] <= 4
    assert len(h["log"]) == 9


def test_segment_fixed_draws_are_rain_quantiles():
    for s in m.seg_table():
        assert s["fixed"] == pytest.approx(math.exp(math.log(s["rain_med"]) + s["z"] * s["rain_sd"]), abs=0.006)
