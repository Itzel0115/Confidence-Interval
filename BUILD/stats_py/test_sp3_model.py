"""SP3《潮線賭桌》模型單元測試（pytest）。數值以 V2 SP3 §3.4／§3.8／§5 與 SP3_BUILD_SPEC 為準。

狀態（2026-12-14，第二輪第一批之後；測試內容未改）：test_poisson_binomial_tails、test_f7_noor_model_and_lr、
test_fair_dealer_lr_is_one_without_cheat、test_r8_binom_test、test_main_fairness_chisq、test_table_audit_regression
對應的題目已移出遊戲主線，留作歷史參考值的回歸測試；其餘測試對應的牌盒與桌規仍是現役。
"""
from __future__ import annotations

import math
import random
from fractions import Fraction as F

import pytest

import sp3_model as m


@pytest.fixture(scope="module")
def main_ref():
    return m.run_main()


@pytest.fixture(scope="module")
def blue_ref():
    return m.run_blue()


@pytest.fixture(scope="module")
def ref():
    return m.reference()


def test_decks_are_full_and_match_numpy_seed():
    for deck in (m.MAIN_DECK, m.BLUE_DECK):
        assert len(deck) == 36 and len(set(deck)) == 36
        assert sorted(r for r, _ in deck) == sorted(list(range(1, 10)) * 4)
    np = pytest.importorskip("numpy")
    base = [(r, s) for r in range(1, 10) for s in m.SUITS]
    for seed, deck in ((m.SEED_MAIN, m.MAIN_DECK), (m.SEED_BLUE, m.BLUE_DECK)):
        perm = np.random.default_rng(seed).permutation(36)
        assert [base[i] for i in perm] == deck


def test_h3_probabilities_and_ev(main_ref):
    h3 = main_ref["hands"][2]
    assert h3["tide"] == 7 and h3["counts"] == [2, 3, 4, 3, 4, 4, 3, 4, 4] and h3["remain_n"] == 31
    assert h3["p_up"] == F(8, 31)
    assert round(float(h3["ev_up"]), 3) == 0.081
    assert round(float(h3["ev_down"]), 3) == -0.091
    assert round(float(h3["ev_tie"]), 3) == 0.065


def test_kelly_closed_form_matches_ternary_search():
    rng = random.Random(7)
    for _ in range(200):
        counts = [rng.randint(0, 4) for _ in range(9)]
        t = rng.randint(2, 8)
        if sum(counts) < 2:
            continue
        for k in ("UP", "DOWN", "TIE"):
            # 三分搜尋比較浮點 g(f)，在平坦極值附近只有 ~sqrt(eps) 精度
            assert abs(m.kelly(k, t, counts) - m.kelly_ternary(k, t, counts)) < 1e-7


def test_h11_kelly_prefers_up_over_bigger_ev_tie(main_ref):
    h = main_ref["hands"][10]
    assert h["tide"] == 6 and h["counts"] == [2, 3, 2, 1, 2, 3, 2, 4, 4]
    assert round(float(h["ev_up"]), 3) == 0.225 and round(float(h["ev_tie"]), 3) == 0.435
    assert round(h["f_up"], 3) == 0.148 and round(h["f_tie"], 3) == 0.043
    assert h["rec_kind"] == "UP" and h["rec_tier"] == "mid" and h["bet_amt"] == 700


def test_h11_staking_reference_table():
    """實作單第 8 節的參考表：第 11 手潮 6、籌碼 4,720、四檔 100／200／700／1,400、押到第 24 手共 14 手。"""
    st = m.h11_staking()
    assert st["tide"] == 6 and st["counts"] == [2, 3, 2, 1, 2, 3, 2, 4, 4] and st["bank"] == 4720
    assert st["stakes"] == [100, 200, 700, 1400] and m.hands_left(11) == 14
    r2 = lambda xs: [round(float(x), 2) for x in xs]
    r4 = lambda xs: [round(float(x), 4) for x in xs]
    assert r2(st["up_net"]) == [19.57, 43.48, 154.35, 313.04]
    assert r4(st["up_final"]) == [1.0546, 1.1148, 1.2458, 1.0074]
    assert r2(st["tie_net"]) == [43.48, 86.96, 304.35, 608.70]
    assert r4(st["tie_final"]) == [1.0944, 1.1253, 0.7457, 0.1708]
    assert r4(st["down_final"]) == [0.9297, 0.8609, 0.5494, 0.2374]
    assert st["best"] == 700


def test_staking_biggest_average_is_not_longest_lasting():
    """平均淨利最高的那一檔（押平潮 1,400）押到最後一手反而剩最少；押漲撐最久的是 700，不是平均最高的 1,400。"""
    st = m.h11_staking()
    nets = [float(x) for x in st["tie_net"]]
    assert nets.index(max(nets)) == 3 and min(st["tie_final"]) == st["tie_final"][3]
    ups = [float(x) for x in st["up_net"]]
    assert ups.index(max(ups)) == 3 and st["best"] == 700


def test_stake_inputs_follow_the_bank():
    """stakes 每一手照當時的籌碼換：第 12 手不是第 11 手的那幾檔。"""
    hs = m.run_main()["hands"]
    assert m.stake_tiers(hs[9]["bank"]) == [100, 200, 700, 1400]
    assert m.stake_tiers(hs[10]["bank"]) != m.stake_tiers(hs[9]["bank"])
    assert m.hands_left(12) == 13 and m.hands_left(24) == 1


def test_reference_bank_path(main_ref):
    banks = [h["bank"] for h in main_ref["hands"]]
    assert banks == [5010, 4910, 4710, 4770, 5190, 5890, 5690, 4890, 4690, 4720, 5880, 5680, 8080, 7680,
                     7380, 7280, 7180, 7510, 8830, 17930, 22930]


def test_h20_and_h21_reach_target(main_ref):
    h20, h21 = main_ref["hands"][19], main_ref["hands"][20]
    assert h20["tide"] == 8 and h20["remain_n"] == 14 and h20["counts"] == [2, 1, 0, 0, 2, 3, 1, 1, 4]
    assert round(float(h20["ev_up"]), 3) == 1.321 and round(h20["f_up"], 3) == 0.197
    assert h20["bet_amt"] == 1300 and h20["net"] == 9100 and h20["bank"] == 17930
    assert h21["bet_amt"] == m.TABLE_MAX and h21["bank"] == 22930
    assert main_ref["final"] == 22930 and main_ref["reached_hand"] == 21 and main_ref["end"] == "REACHED"


def test_h8_branches():
    b = m.run_main({8: ("DOWN", 300)})
    c = m.run_main({8: ("DOWN", 1000)})
    assert b["hands"][7]["bank"] == 5990 and c["hands"][7]["bank"] == 6690
    assert (b["final"], b["reached_hand"]) == (22100, 20)
    assert (c["final"], c["reached_hand"]) == (23880, 20)


def test_settle_rules():
    assert m.settle("UP", 7, 8, 200) == 200 * 6 // 2 // 10 * 10  # 6:2 → 600
    assert m.settle("UP", 5, 5, 700) == -350
    assert m.settle("TIE", 5, 5, 300) == 3000
    assert m.settle("DOWN", 3, 2, 100) == 300
    assert m.settle("UP", 4, 7, 300) == 180  # 300 × 3/5
    assert m.settle("UP", 6, 8, 700) == 1160


def test_bet_tiers_and_clamps():
    assert m.bet_amount("small", 4710) == 200
    assert m.bet_amount("mid", 5190) == 700
    assert m.bet_amount("big", 22000) == 5000
    assert m.bet_amount("min", 80) == 80
    assert m.tier_of(0.0) == "min" and m.tier_of(0.099) == "small" and m.tier_of(0.10) == "mid" and m.tier_of(0.30) == "big"


def test_main_deck_never_reshuffles():
    worst = m.run_main(policy=lambda h, t, c, b: ("TIE", 100))
    assert worst["cards_used"] <= 36


def test_blue_reference_round_table(blue_ref):
    r = blue_ref["rounds"]
    assert [x["p_call"] for x in r] == [F(16, 35), F(4, 17), F(5, 11), F(8, 31), F(1, 3), F(7, 29), F(11, 27), F(4, 13),
                                         F(3, 8), F(7, 23), F(4, 11), F(3, 10)]
    assert [x["card"] for x in r] == [3, 5, 1, 4, 3, 1, 7, 9, 7, 6, 9, 2]
    assert [x["round"] for x in r if x["deal_pos"] == 2] == [3, 5, 6, 11, 12]
    assert blue_ref["wins"] == 9 and blue_ref["net"] == 14000


def test_blue_suspicion_path(blue_ref):
    assert [x["susp"] for x in blue_ref["rounds"]] == [0, 12, 12, 24, 30, 42, 42, 48, 54, 60, 66, 72]
    assert blue_ref["susp"] == 72 and blue_ref["flag"] == 2
    assert m.susp_inc(F(55, 100)) == -4 and m.susp_inc(F(40, 100)) == 0 and m.susp_inc(F(30, 100)) == 6
    assert m.susp_inc(F(20, 100)) == 12 and m.susp_inc(F(199, 1000)) == 25


def test_poisson_binomial_tails(blue_ref):
    ps = [x["p_call"] for x in blue_ref["rounds"]]
    d = m.pb_dist(ps)
    assert sum(d) == 1
    assert round(float(sum(ps)), 4) == 4.0378
    assert round(float(m.pb_tail(ps, 9)), 6) == 0.003718
    assert round(float(m.pb_tail(ps[:8], 6)), 6) == 0.018793
    assert round(float(m.pb_tail(ps, 9) - d[9] / 2), 5) == 0.00211


def test_f7_noor_model_and_lr(blue_ref):
    q = [round(float(x["q_noor"]), 4) for x in blue_ref["rounds"]]
    assert q == [0.7126, 0.3568, 0.6175, 0.4559, 0.6426, 0.3780, 0.6581, 0.4495, 0.6196, 0.4438, 0.4222, 0.5211]
    lr = [float(x["cum_lr"]) for x in blue_ref["rounds"]]
    assert round(lr[7], 2) == 9.31 and round(lr[9], 2) == 12.30
    assert round(float(blue_ref["lr"]), 6) == 24.797902


def test_fair_dealer_lr_is_one_without_cheat():
    """努兒不出千時（模型外）F7 信念不變的基本性質：均勻信念下 q ≥ p_call。"""
    out = m.run_blue(policy=m.strong_call)
    for x in out["rounds"]:
        assert x["q_noor"] >= x["p_call"]


def test_r8_binom_test(ref):
    assert ref["w8"] == 6
    assert round(float(ref["p_bar8"]), 5) == 0.33686
    assert round(float(m.binom_upper(6, 8, ref["p_bar8"])), 6) == 0.020768
    lo = m.clopper_lower_greater(6, 8)
    assert abs(m._binom_upper_f(6, 8, lo) - 0.05) < 1e-12


def test_main_fairness_chisq(ref):
    assert len(ref["main_pw"]) == 21 and ref["main_wins"] == 11
    assert round(float(sum(ref["main_pw"])), 2) == 10.41
    assert round(ref["chisq_main"]["p_value"], 4) == 0.7980
    d = m.pb_dist(ref["main_pw"])
    assert round(float(sum(d[11:])), 3) == 0.484


def test_table_audit_regression(ref):
    fit = ref["fit"]
    assert len(m.TABLE_AUDIT) == 12 and m.TABLE_AUDIT[-1]["table"] == "藍廳(今晚・努兒)"
    assert round(float(fit["a"]), 4) == 1.7893 and round(float(fit["b"]), 4) == 0.8117
    assert round(float(fit["res"][11]), 4) == 3.9314
    assert round(fit["rstandard"][11], 3) == 3.074 and round(fit["z_res"][11], 3) == 2.818
    assert fit["outlier_idx"] == 12
    assert all(abs(z) < 1.2 for z in fit["rstandard"][:11])
    assert sum(fit["res"]) == 0


def test_truth_json_shape():
    t = m.build_truth()
    assert t["main_ref"]["final"] == 22930 and len(t["main_ref"]["hands"]) == 21
    assert t["blue_ref"]["net"] == 14000 and t["blue_ref"]["susp"] == 72
    assert math.isclose(t["r_tasks"]["r4"]["p_pb"], 0.003718151524362271, rel_tol=0, abs_tol=1e-15)
    assert len(t["r_tasks"]["r5"]["rows"]) == 12
