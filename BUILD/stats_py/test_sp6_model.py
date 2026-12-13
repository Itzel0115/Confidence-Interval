"""SP6《子午線》驗證案例 V01–V25（V2 SP6 §3.10）＋ 結構性檢查。執行：python -m pytest BUILD/stats_py/test_sp6_model.py"""
import math

import pytest

import sp6_model as m

R = (3, 1, 1, 0, 0, 0)


def plan(**kw):
    return tuple(kw.get(g, 0) for g in m.PLAN_GUESTS)


# ---------------------------------------------------------------- 6A
def test_v01_kroll_logit_and_score():
    assert m.kestrel_logit("K", 3) == pytest.approx(1.65, abs=1e-12)
    assert round(m.kestrel_score("K", 3), 3) == 0.839


def test_v01b_score_table_matches_gt():
    st = m.score_table()
    expect = {"K": [0.006, 0.321, 0.611, 0.839], "D": [0.095, 0.896, 0.966, 0.990], "P": [0.354, 0.978, 0.993, 0.998],
              "V": [0.010, 0.463, 0.741, 0.905], "S": [0.047, 0.802, 0.931, 0.978], "R": [0.063, 0.846, 0.948, 0.984],
              "W": [0.002, 0.109, 0.289, 0.574]}
    for g, v in expect.items():
        assert [round(x, 3) for x in st[g]] == v
    assert round(st["O"][0], 3) == 0.978


def test_v02_kroll_cross_probs():
    assert [round(m.pbinom_upper(3, n, 0.9), 4) for n in (3, 4, 5)] == [0.729, 0.9477, 0.9914]


def test_v03_reference_plan():
    ev = m.plan_eval(R)
    assert ev["crash"] == pytest.approx(0.94122, abs=1e-12)
    assert ev["exp_dmg"] == pytest.approx(8.145, abs=1e-12)
    assert ev["rout"] == pytest.approx(0.6561, abs=1e-12)


def test_v04_spread_plan():
    ev = m.plan_eval(plan(D=2, P=2))
    assert ev["crash"] == pytest.approx(0.9801, abs=1e-12)
    assert ev["exp_dmg"] == pytest.approx(4.95, abs=1e-12)
    assert ev["rout"] == 0


def test_v05_all_in_kroll_never_collapses():
    ev = m.plan_eval(plan(K=5))
    assert ev["crash"] == 0
    assert round(ev["exp_dmg"], 3) == 4.957


def test_v06_sommelier_boundary():
    assert m.need_for("W", 0.80) is None
    assert m.need_for("W", 0.50) == 3
    assert m.kestrel_score("W", 3) < 0.80 <= m.kestrel_score("K", 3)
    assert m.kestrel_score("W", 3) >= 0.50
    assert m.flagged_at("W", 5, 0.50) and not m.flagged_at("W", 5, 0.80)
    assert m.plan_eval(plan(W=3, D=1, P=1))["crash"] == pytest.approx(0.81, abs=1e-12)


def test_v07_fixed_stream_and_slot_invariance():
    assert round(m.u_import("P", 1), 4) == 0.0965
    a = m.import_run(R, ["D", "P", "K", "K", "K"])
    b = m.import_run(R, ["K", "K", "K", "D", "P"])
    assert a["k"] == b["k"] == [3, 1, 0, 0, 0, 0]
    d = m.demo_run(R, a["k"], i1=False)
    assert (d["D"], d["m"], d["tier"]) == (8, 2, "ROUT")


def test_v07b_reference_u_table():
    assert [round(m.u_import("K", n), 4) for n in (1, 2, 3, 4, 5)] == [0.5448, 0.7368, 0.1653, 0.2444, 0.3713]
    assert round(m.u_import("D", 1), 4) == 0.5241
    assert round(m.u_import("W", 3), 4) == 0.0125
    assert [round(m.u_import("V", n), 4) for n in (1, 2, 3)] == [0.5409, 0.9060, 0.2600]


def test_v08_surprise_order():
    bits = {g: round(m.bits_of(g), 2) for g in "WKVRDP"}
    assert bits == {"W": 8.97, "K": 7.38, "V": 6.64, "R": 3.99, "D": 3.40, "P": 1.50}
    assert m.audit_order(["D", "K", "P"]) == ["K", "D", "P"]
    assert m.audit_order(["D", "K", "R"])[0] == "R"


def test_v09_d0_formula():
    assert m.d0_of(2, True, False, False) == 180
    assert m.d0_of(2, False, False, False) == 120
    assert m.d0_of(3, True, False, False) == 150
    assert m.d0_of(3, True, False, True) == 120
    assert m.d0_of(3, True, True, False) == 20


def _ref_race(stalls, queue=None):
    fx = m.fixed_draws_6c()
    fl = ["K", "D"]
    A = m.scale_A(fx["A120"], True)
    q = queue or m.records_of(fl, [3, 1, 0, 0, 0, 0])
    return m.race(q, m.audit_order(fl), 180.0, fx["X"], fx["S"], A, stalls)


def test_v10_reference_race_clean():
    fx = m.fixed_draws_6c()
    assert fx["X"][:4] == [71.2, 53.2, 58.0, 63.9]
    assert fx["S"] == [35.5, 31.9]
    assert fx["A120"][0] == 144.4
    rc = _ref_race([30.0, 150.0])
    assert rc["done"]["K3"] == pytest.approx(222.4) and rc["opens"][0]["t"] == pytest.approx(247.4)
    assert rc["done"]["D1"] == pytest.approx(286.3) and rc["opens"][1]["t"] == pytest.approx(391.8)
    assert rc["discovered"] is False


def test_v11_one_card_or_wrong_queue_discovered():
    one = _ref_race([30.0])
    assert one["opens"][0]["t"] == pytest.approx(215.5) and one["discovered"]
    wrong = _ref_race([30.0, 150.0], ["D1", "K1", "K2", "K3"])
    assert wrong["done"]["K3"] == pytest.approx(286.3) and wrong["discovered"]


def test_v11b_kroll_window_blocks_stall():
    rc = _ref_race([110.0, 120.0])
    assert rc["opens"][0]["t"] == pytest.approx(180.0) and rc["discovered"]


def test_v12_mc_probabilities():
    fl = ["K", "D"]
    k = [3, 1, 0, 0, 0, 0]
    assert m.mc_6c(k, fl, 180, True, "her", 2, n=100_000) == pytest.approx(0.855, abs=0.006)
    assert m.mc_6c(k, fl, 180, True, "her", 1, n=100_000) == pytest.approx(0.433, abs=0.006)
    assert m.mc_6c(k, fl, 180, True, "her", 0, n=100_000) == pytest.approx(0.051, abs=0.006)
    assert m.mc_6c(k, fl, 180, True, "score", 2, n=100_000) == pytest.approx(0.168, abs=0.006)


def test_v12b_normal_approx():
    p = m.pnorm(30 / math.sqrt(675 + 2 * 20 ** 2 / 12))
    assert p == pytest.approx(0.8647, abs=1e-4)


def test_v13_over_remedy():
    assert round(m.u_import("P", 1, 1), 4) == 0.8528
    d = m.demo_run(R, [3, 1, 0, 0, 0, 0], i1=True, remedies=["I2"])
    assert "P" in d["flagged"] and d["used_i2"]
    assert m.d0_of(d["m"], d["rout"], False, True) == 120
    p = m.mc_6c(d["k"], d["flagged"], 120, True, "her", 2, n=100_000)
    assert p == pytest.approx(0.128, abs=0.008)


# ---------------------------------------------------------------- 6D
def test_v14_drive_ochiai():
    c_raw = m.drive_scan("C", "raw")
    e_all = m.drive_scan("E", "all")
    e_raw = m.drive_scan("E", "raw")
    c_all = m.drive_scan("C", "all")
    assert (c_raw["M"], c_raw["n_call"], c_raw["n_q"]) == (6, 7, 6)
    assert c_raw["ochiai"] == pytest.approx(6 / math.sqrt(42), abs=1e-15)
    assert (c_raw["tau_lo"], c_raw["tau_hi"]) == (2.0, 2.4)
    assert e_all["ochiai"] == pytest.approx(1.0, abs=1e-15)
    assert round(e_raw["ochiai"], 3) == 0.745
    assert round(c_all["ochiai"], 3) == 0.756


def test_v14b_decoy_trap():
    assert m.drive_scan("E", "all")["ochiai"] > m.drive_scan("C", "all")["ochiai"]
    assert m.drive_scan("C", "raw")["ochiai"] > m.drive_scan("E", "raw")["ochiai"]


def test_v15_other_drives_and_baseline():
    assert round(m.drive_scan("B", "raw")["ochiai"], 3) == 0.258
    assert round(m.drive_scan("F", "raw")["ochiai"], 3) == 0.548
    assert m.perm_baseline("F", "raw", 600) == pytest.approx(0.14, abs=0.06)
    assert m.perm_baseline("C", "raw", 300) < 0.01


# ---------------------------------------------------------------- 6E
def test_v16_theta_and_ranks():
    th = m.theta_of(m.HABIT_REF)
    assert [round(x, 3) for x in th] == [0.750, 0.714, 0.667]
    for rnd, top in ((1, "1A"), (2, "2A"), (3, "3B")):
        o, s = m.round_rank(th, rnd)[0]
        assert o == top and round(s, 3) == 0.357


def test_v17_round1_bayes():
    post = m.r1_posterior(m.theta_of(m.HABIT_REF), "B")
    assert round(post["1A"], 3) == 0.889 and post["1B"] == 0 and round(post["1C"], 3) == 0.111


def test_v18_minimax():
    mm = m.minimax(m.R_WIN)
    assert [round(x, 3) for x in mm["p_star"]] == [0.332, 0.310, 0.358]
    assert round(mm["v_star"], 3) == 0.335
    assert [round(x, 3) for x in mm["q_star"][:2]] == [0.336, 0.380]
    assert mm["q_star"][2] == pytest.approx(0.285, abs=1e-3)
    assert sum(mm["q_star"]) == pytest.approx(1.0, abs=1e-12)


def test_v19_die_allocations():
    assert m.die_guarantee((7, 6, 7), m.R_WIN) == pytest.approx(0.3475, abs=1e-12)
    assert m.die_guarantee((6, 6, 6), m.R_WIN) == pytest.approx(0.350, abs=1e-12)
    assert round(m.die_guarantee((6, 6, 7), m.R_WIN), 3) == 0.342
    for w in ((20, 0, 0), (0, 20, 0), (0, 0, 20)):
        assert m.die_guarantee(w, m.R_WIN) == pytest.approx(0.80, abs=1e-12)
    assert m.best_die(m.R_WIN)[0] == (7, 6, 7)


def test_v19b_r4_variant():
    w, g = m.best_die(m.R_WIN_R4)
    assert w == (7, 7, 6) and g == pytest.approx(0.3425, abs=1e-12)
    mm4 = m.minimax(m.R_WIN_R4)
    assert round(mm4["v_star"], 3) == 0.324


def test_v20_no_window_risk():
    zero = (0.0, 0.0, 0.0)
    assert round(m.minimax(zero)["v_star"], 3) == 0.267
    assert m.die_guarantee((7, 7, 6), zero) == pytest.approx(0.28, abs=1e-12)
    assert m.die_guarantee((6, 6, 6), zero) == pytest.approx(0.8 / 3, abs=1e-12)


def test_v21_reference_duel():
    fx = m.fixed_draws_6e()
    assert round(fx["u2"], 4) == 0.1881 and fx["die"] == 4 and round(fx["u3"], 4) == 0.5127
    assert round(fx["v3"], 4) == 0.9644 and round(fx["u1"], 4) == 0.9366
    d = m.duel()
    assert d["block1"] == "1A" and not d["contact1"]
    assert d["block2"] == "2B" and d["contact2"]
    assert d["block3"] == "3C" and d["exit3"] == "3A" and not d["fail3"] and d["route"] == "FRONT_DOOR"
    assert d["p_fail_vs_block"] == pytest.approx(0.330, abs=1e-12)
    assert round(d["p_fail_vs_q"], 3) == 0.335


def test_v22_anti_habit_front_door_top():
    th = m.theta_of(((0, 6), (0, 5), (0, 4)))
    o, s = m.round_rank(th, 3)[0]
    assert o == "3A" and round(s, 3) == 0.625
    assert m.duel(habit=((0, 6), (0, 5), (0, 4)))["block3"] == "3C"  # 她的守法仍依 q*


def test_v23_timeout_walks_supply_door():
    d = m.duel(timeout=True)
    assert d["exit3"] == "3B" and d["die"] is None and not d["fail3"]


def test_v24_live_example_remedy_card():
    # 克3＋達2，克羅爾第 2 筆失敗 → 克 0.611、達 0.966 → D=3, m=1 → 需要補救
    d = m.demo_run(plan(K=3, D=2), [2, 2, 0, 0, 0, 0], i1=False)
    assert (d["D_base"], d["m_base"]) == (3, 1) and d["tier"] == "SAFETY_NET"
    d2 = m.demo_run(R, [2, 1, 1, 0, 0, 0], i1=False)
    assert (d2["D_base"], d2["m_base"]) == (5, 2) and d2["tier"] == "COLLAPSE"
    d3 = m.demo_run(plan(K=3, D=2), [2, 2, 0, 0, 0, 0], i1=True, remedies=["I3"])
    assert d3["tier"] == "REMEDY" and "K" in d3["flagged"] and d3["D"] == 3 + 5 + 1 + 1


def test_v25_her_mix_unexploitable():
    q = m.minimax(m.R_WIN)["q_star"]
    for w in ((20, 0, 0), (0, 20, 0), (0, 0, 20), (7, 6, 7)):
        assert m.expected_vs_q(w, m.R_WIN, q) == pytest.approx(m.minimax(m.R_WIN)["v_star"], abs=1e-12)


# ---------------------------------------------------------------- 結構
def test_462_allocations_and_front():
    allocs = m.all_allocations()
    assert len(allocs) == 462 and len(set(allocs)) == 462
    rows = [{"key": m.alloc_key(a), **m.plan_eval(a)} for a in allocs]
    m.pareto_front(rows)
    front = {r["key"] for r in rows if r["front"]}
    for must in ("3,1,1,0,0,0", "0,1,1,3,0,0", "0,3,2,0,0,0", "0,2,2,0,0,0", "0,2,2,0,1,0"):
        assert must in front
    assert "5,0,0,0,0,0" not in front and "0,1,1,0,0,0" not in front


def test_remedy_table():
    assert round(m.remedy_crash(R, "I2"), 3) == 0.999
    assert round(m.remedy_crash(R, "I3"), 3) == 0.985
    assert round(m.remedy_crash(plan(K=3, D=2), "I3"), 3) == 0.962


def test_r2_rank_rule():
    th = m.theta_of(m.HABIT_REF)
    assert m.r2_block(th, "1B") == "2B"
    assert m.r2_block(th, "1A") == "2A"
    assert m.r2_block(th, "1C") == "2C"


def test_launch_side_and_swim():
    assert m.duel(weights=(0, 0, 20))["exit3"] == "3C"
    d = m.duel(weights=(0, 0, 20))
    assert d["fail3"] and d["route"] == "SWIM"
    assert d["launch_side"] == "SUPPLY_DOOR"


def test_truth_written_consistently():
    truth, rows = m.build()
    assert len(rows) >= 100
    assert truth["ref_6c"]["discovered"] is False
    assert truth["ref_6e"]["route"] == "FRONT_DOOR"
    assert truth["plans"]["3,1,1,0,0,0"]["front"]
