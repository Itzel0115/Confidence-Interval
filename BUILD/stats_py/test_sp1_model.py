"""SP1 模型單元測試：V1–V16（BUILD_SPEC 修正版）＋非法輸入＋6B 時間帳窮舉。

執行：python -m pytest BUILD/stats_py/test_sp1_model.py -v
"""
from fractions import Fraction as F
from itertools import product

import pytest

import sp1_model as m


def r4(post):
    return tuple(round(float(post[c]), 4) for c in post)


def r3(post):
    return tuple(round(float(post[c]), 3) for c in post)


# ---------------------------------------------------------------------------
# V1–V16
# ---------------------------------------------------------------------------

def test_V1_no_evidence_is_uniform_prior():
    p = m.posterior(set())
    assert all(v == F(1, 3) for v in p.values())
    assert r4(p) == (0.3333, 0.3333, 0.3333)


def test_V2_E1_only():
    p = m.posterior({"E1"})
    assert p == {"A": F(1, 5), "B": F(1, 5), "C": F(3, 5)}


def test_V3_E1_E4_single_card_flip():
    p = m.posterior({"E1", "E4"})
    assert r4(p) == (0.0277, 0.8892, 0.0831)
    assert m.argmax_candidate(p) == "B"


def test_V4_reference_run_E1_E2_E4():
    assert r4(m.posterior({"E1", "E2", "E4"})) == (0.0021, 0.9126, 0.0853)


def test_V5_best_pair_E1_E3_E4():
    assert r4(m.posterior({"E1", "E3", "E4"})) == (0.0014, 0.9133, 0.0853)


def test_V6_dependent_trap_and_prior_hit_rates():
    p = m.posterior({"E1", "E2", "E3"})
    assert r4(p) == (0.0109, 0.2473, 0.7419)
    assert r3(p) == (0.011, 0.247, 0.742)
    assert m.argmax_candidate(p) == "C"  # 機率最高者為 C → 6B 補救
    h23 = m.prior_expected_hit_rate({"E2", "E3"})
    h4 = m.prior_expected_hit_rate({"E4"})
    assert round(float(h23), 4) == 0.7856
    assert round(float(h4), 4) == 0.8424
    assert h23 < h4
    # 誤用獨立模型會高估成 0.859
    assert round(float(m.prior_expected_hit_rate({"E2", "E3"}, model="independent")), 3) == 0.859


def test_V7_fully_dependent_sensitivity_equals_E1_E2():
    full = m.posterior({"E1", "E2", "E3"}, model="fully_dependent")
    assert full == m.posterior({"E1", "E2"})
    assert r4(full) == (0.0182, 0.2455, 0.7364)
    # 三種模型下決策不變（C 領先）
    for model in m.MODELS:
        assert m.argmax_candidate(m.posterior({"E1", "E2", "E3"}, model=model)) == "C"
    # 獨立模型參考值
    assert r3(m.posterior({"E1", "E2", "E3"}, model="independent")) == (0.001, 0.250, 0.749)


def test_V8_time_boundary_E4_greys_out():
    clock, acq = m.simulate_platform_clock(
        [("request", "E2"), ("think", 5), ("request", "E3"), ("think", 5)])
    assert clock == 121 and m.clock_label(clock) == "22:02:01"
    assert clock + m.EVIDENCE["E4"].cost_s == 211 > m.DEADLINE_S
    assert not m.can_request("E4", clock, acq)
    with pytest.raises(ValueError):
        m.simulate_platform_clock([("request", "E2"), ("think", 5), ("request", "E3"),
                                   ("think", 5), ("request", "E4")])


def test_V9_timeout_oscar_picks_C_then_exclude():
    p = m.posterior({"E1"})
    assert m.argmax_candidate(p) == "C"
    assert m.posterior({"E1"}, excluded="C") == {"A": F(1, 2), "B": F(1, 2)}


def test_V10_door_chip_after_excluding_C():
    before = m.posterior({"E1"}, excluded="C")
    after = m.posterior({"E1", "E4"}, excluded="C")
    assert r4(after) == (0.0302, 0.9698)
    assert after["B"] > before["B"]
    res = m.remedy_run({"E1"}, "C", [(40, "chip", None), (34, "pick", "B")])
    assert res.got_plaque and res.by == "player" and res.end_remaining == 28
    assert "E4" in res.acquired


def test_V11_corrected_remedy_E1_E2_E3_exclude_C():
    p = m.posterior({"E1", "E2", "E3"}, excluded="C")
    assert r4(p) == (0.0420, 0.9580)   # 修正 F1：舊獨立模型殘值 0.0035/0.9965 作廢
    assert r3(p) == (0.042, 0.958)
    assert r4(p) != (0.0035, 0.9965)


def test_V12_against_evidence_then_second_wrong():
    p = m.posterior({"E1"}, excluded="A")
    assert p == {"B": F(1, 4), "C": F(3, 4)}
    res = m.remedy_run({"E1"}, "A", [(40, "pick", "C")])
    assert res.second_wrong and res.by == "oscar" and res.got_plaque
    assert res.excluded == ("A", "C")
    assert res.end_remaining >= 0


def test_V13_exit_arcade_standard():
    seq = m.follow_update(m.EXIT_P0, ["R", "N", "N"])
    assert seq[0] == F(10, 19)
    assert [round(float(x), 4) for x in seq] == [0.5263, 0.3883, 0.2662]


def test_V14_exit_harbor_standard():
    seq = m.follow_update(m.EXIT_P0, ["R", "R", "N", "N", "N"])
    assert [round(float(x), 4) for x in seq] == [0.5263, 0.7874, 0.6791, 0.5474, 0.4087]


def test_V15_exit_classification_bias():
    seq = m.follow_update(m.EXIT_P0, ["S"])
    assert seq[0] == F(5, 16) and seq[0] < m.EXIT_THRESHOLD
    assert [round(float(x), 4) for x in m.follow_update(m.EXIT_P0, ["S", "N", "N"])] == [0.3125, 0.2062, 0.1292]
    assert [round(float(x), 4) for x in m.follow_update(m.EXIT_P0, ["S", "R", "N", "N", "N"])] == \
        [0.3125, 0.6024, 0.4640, 0.3310, 0.2204]


def test_V16_illegal_classification_bounces_probability_unchanged():
    for bad in ("C", "N"):
        accepted, p = m.try_classify(m.EXIT_P0, "seg1_bigman_two_cams", bad)
        assert not accepted and p == F(1, 4)
    accepted, p = m.try_classify(m.EXIT_P0, "seg1_bigman_two_cams", "R")
    assert accepted and p == F(10, 19)


# ---------------------------------------------------------------------------
# 合約補充鎖定值
# ---------------------------------------------------------------------------

def test_four_cards_theoretical():
    assert r4(m.posterior({"E1", "E2", "E3", "E4"})) == (0.0012, 0.9134, 0.0853)
    assert r3(m.posterior({"E1", "E2", "E3", "E4"})) == (0.001, 0.913, 0.085)


@pytest.mark.parametrize("key,expected", [
    ("E1", 0.6000), ("E1+E2", 0.7344), ("E1+E3", 0.7836), ("E1+E2+E3", 0.7856),
    ("E1+E4", 0.8424), ("E1+E2+E4", 0.8912), ("E1+E3+E4", 0.9097)])
def test_prior_expected_hit_rate_table(key, expected):
    buy = m.parse_key(key) - {"E1"}
    assert round(float(m.prior_expected_hit_rate(buy)), 4) == expected


@pytest.mark.parametrize("key,exC,exA", [
    ("E1", (0.5, 0.5), (0.25, 0.75)),
    ("E1+E2", (0.069, 0.931), (0.25, 0.75)),
    ("E1+E3", (0.0455, 0.9545), (0.25, 0.75)),
    ("E1+E4", (0.0302, 0.9698), (0.9146, 0.0854)),
    ("E1+E2+E4", (0.0023, 0.9977), (0.9146, 0.0854)),
    ("E1+E3+E4", (0.0015, 0.9985), (0.9146, 0.0854)),
    ("E1+E2+E3+E4", (0.0014, 0.9986), (0.9146, 0.0854)),
])
def test_remedy_table(key, exC, exA):
    s = m.parse_key(key)
    assert r4(m.posterior(s, excluded="C")) == exC
    assert r4(m.posterior(s, excluded="A")) == exA


def test_joint_table_marginals_match_single_cards():
    for is_c, idx in ((True, 0), (False, 1)):
        p2 = sum(v[idx] for (o2, _), v in m.JOINT_E2_E3.items() if o2 == 1)
        p3 = sum(v[idx] for (_, o3), v in m.JOINT_E2_E3.items() if o3 == 1)
        assert sum(v[idx] for v in m.JOINT_E2_E3.values()) == 1
        assert p2 == (m.EVIDENCE["E2"].p_courier if is_c else m.EVIDENCE["E2"].p_not_courier)
        assert p3 == (m.EVIDENCE["E3"].p_courier if is_c else m.EVIDENCE["E3"].p_not_courier)


def test_exit_lr_exact_fractions():
    assert m.EXIT_LR == {"N": F(4, 7), "S": F(15, 11), "R": F(10, 3), "C": F(5)}


def test_posteriors_sum_to_one_all_subsets():
    for k in range(5):
        for combo in product([0, 1], repeat=4):
            acq = {e for e, on in zip(m.EVIDENCE_IDS, combo) if on}
            for model in m.MODELS:
                assert sum(m.posterior(acq, model=model).values()) == 1
                assert sum(m.posterior(acq, excluded="C", model=model).values()) == 1


# ---------------------------------------------------------------------------
# 6B 時間帳：窮舉所有合法計畫，保證零溢出、一定在 00:00 前取得
# ---------------------------------------------------------------------------

def _all_plans(acquired, first_wrong, step=F(1, 2)):
    starts = [F(40) - i * step for i in range(int(28 / step) + 1)]  # 40 → 12
    remaining_cands = [c for c in m.CANDIDATES if c != first_wrong]
    yield []
    for t in starts:
        for c in remaining_cands:
            yield [(t, "pick", c)]
        if "E4" not in acquired:
            yield [(t, "chip", None)]
            for t2 in starts:
                if t2 <= t - m.REMEDY_CHIP_S:
                    for c in remaining_cands:
                        yield [(t, "chip", None), (t2, "pick", c)]


@pytest.mark.parametrize("acq_key", ["E1", "E1+E2", "E1+E3", "E1+E2+E3", "E1+E4", "E1+E2+E4"])
@pytest.mark.parametrize("first_wrong", ["A", "C"])
def test_remedy_ledger_never_overflows(acq_key, first_wrong):
    acq = m.parse_key(acq_key)
    n = 0
    for plan in _all_plans(acq, first_wrong):
        res = m.remedy_run(acq, first_wrong, plan)
        assert res.got_plaque
        assert 0 <= res.end_remaining <= 40
        n += 1
    assert n > 50


def test_remedy_auto_takeover_exactly_ten_seconds():
    res = m.remedy_run({"E1"}, "C", [])
    assert res.by == "oscar" and res.end_remaining == 0  # 4s 速探 + 6s 下手
    res = m.remedy_run({"E1", "E4"}, "C", [])
    assert res.end_remaining == 4                         # 已有 E4，直接 6s 下手


def test_remedy_illegal_inputs():
    with pytest.raises(ValueError):
        m.remedy_run({"E1"}, "B")                         # B 不可能是第一次錯選
    with pytest.raises(ValueError):
        m.remedy_run({"E1", "E4"}, "C", [(40, "chip", None)])  # 已有 E4
    with pytest.raises(ValueError):
        m.remedy_run({"E1"}, "C", [(11, "chip", None)])   # 剩 < 12s 停用
    with pytest.raises(ValueError):
        m.remedy_run({"E1"}, "C", [(40, "pick", "C")])    # 已排除
    with pytest.raises(ValueError):
        m.remedy_run({"E1"}, "C", [(40, "jump", None)])
    with pytest.raises(ValueError):
        m.remedy_run({"E2"}, "C")                         # 缺 E1


# ---------------------------------------------------------------------------
# 非法輸入防呆
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("bad", [{"E5"}, ["E1", "E1"], {"e1"}, [1]])
def test_posterior_rejects_bad_evidence(bad):
    with pytest.raises((ValueError, TypeError)):
        m.posterior(bad)


def test_posterior_rejects_string_and_bad_args():
    with pytest.raises(TypeError):
        m.posterior("E1")
    with pytest.raises(ValueError):
        m.posterior({"E1"}, excluded="D")
    with pytest.raises(ValueError):
        m.posterior({"E1"}, excluded=["A", "B", "C"])
    with pytest.raises(ValueError):
        m.posterior({"E1"}, model="bayes-ish")


def test_hit_rate_rejects_E1_in_purchase():
    with pytest.raises(ValueError):
        m.prior_expected_hit_rate({"E1", "E4"})


def test_follow_update_rejects_bad_input():
    with pytest.raises(ValueError):
        m.follow_update(0, ["R"])
    with pytest.raises(ValueError):
        m.follow_update(1, ["R"])
    with pytest.raises(ValueError):
        m.follow_update(F(1, 4), ["X"])
    with pytest.raises(TypeError):
        m.follow_update(F(1, 4), "RNN")
    with pytest.raises(ValueError):
        m.try_classify(F(1, 4), "no_such_card", "R")


def test_can_request_rules():
    assert m.can_request("E4", 120, {"E1"})
    assert not m.can_request("E4", 121, {"E1"})
    assert not m.can_request("E2", 0, {"E1", "E2"})
    with pytest.raises(ValueError):
        m.can_request("E1", 0)
    with pytest.raises(ValueError):
        m.can_request("E2", -1)


def test_parse_key_roundtrip():
    for k in ["NONE", "E1", "E1+E2+E3+E4", "E1+E3+E4"]:
        assert m.evidence_key(m.parse_key(k)) == k
    with pytest.raises(ValueError):
        m.parse_key("E1+E9")


# ---------------------------------------------------------------------------
# 口語化與評價
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("p,word", [(0.889, "九成"), (0.913, "九成"), (0.742, "七成"),
                                     (0.6, "六成"), (0.2, "兩成"), (0.25, "三成"), (0.526, "五成")])
def test_speak_prob(p, word):
    assert m.speak_prob(F(str(p))) == word


def test_grade_reference_run_all_A():
    g = m.grade(m.RunState(frozenset({"E1", "E2", "E4"}), "B", None, "R", "arcade"))
    assert (g["outcome"], g["judgment"], g["analysis"], g["overall"]) == ("A", "A", "A", "A")
    assert g["summary_line"] == "柯倫小姐，提奧多要是知道妳今晚這麼準，一定會嫉妒。" and g["luck"] is None


def test_grade_trap_run():
    g = m.grade(m.RunState(frozenset({"E1", "E2", "E3"}), "C", "player", "R", "harbor"))
    assert g["outcome"] == "C"          # 月台＋出站兩段補救
    assert g["judgment"] == "C"         # 最高者但 < .85，且出站與機率條相反
    assert g["analysis"] == "B"         # 同時買了 E2 與 E3
    assert g["luck"] == {"kind": "unlucky", "per_1000": 742}


def test_grade_lucky_blind_guess():
    g = m.grade(m.RunState(frozenset({"E1"}), "B", None, "R", "arcade"))
    assert g["outcome"] == "A" and g["judgment"] == "C"
    assert g["luck"] == {"kind": "lucky", "per_1000": 200}


def test_path4_lucky_overall_capped_at_B():
    # v2.1 防呆：A/C/A 眾數雖為 A，但判斷品質 C → 綜合上限 B
    g = m.grade(m.RunState(frozenset({"E1"}), "B", None, "R", "arcade"))
    assert (g["outcome"], g["judgment"], g["analysis"]) == ("A", "C", "A")
    assert g["overall"] == "B"
    assert g["summary_line"] == m.SUMMARY_LINES["B"]


def test_judgment_C_never_overall_A_exhaustive():
    keys = ["E1", "E1+E2", "E1+E3", "E1+E2+E3", "E1+E4", "E1+E2+E4", "E1+E3+E4", "E1+E2+E3+E4"]
    seen_cap = 0
    for key, des, cls, route in product(keys, ["A", "B", "C", None], ["R", "S"], ["arcade", "harbor", "oscar"]):
        remedy = None if des == "B" else ("oscar" if des is None else "player")
        g = m.grade(m.RunState(m.parse_key(key), des, remedy, cls, route))
        if g["judgment"] == "C":
            assert g["overall"] != "A"
            seen_cap += g["outcome"] == "A" and g["analysis"] == "A"
    assert seen_cap >= 1


def test_grade_timeout_is_oscar_platform():
    g = m.grade(m.RunState(frozenset({"E1"}), None, "oscar", "R", "arcade"))
    assert g["outcome"] == "C" and g["platform_item"] == "timeout"


def test_grade_mode():
    g = m.grade(m.RunState(frozenset({"E1", "E4"}), "B", None, "S", "harbor"))
    assert g["outcome"] == "B"
    assert g["judgment"] == "A"   # S → 0.3125 < .5，照原路與機率條一致
    assert g["analysis"] == "B"
    assert g["overall"] == "B"


def test_grade_three_way_tie_takes_lower():
    # 結果 B、判斷 A、分析 C → 三者平手 → 取低 C
    g = m.grade(m.RunState(frozenset({"E1", "E2", "E3", "E4"}), "B", None, "S", "harbor"))
    assert (g["outcome"], g["judgment"], g["analysis"]) == ("B", "A", "C")
    assert g["overall"] == "C"


def test_grade_rejects_missing_remedy():
    with pytest.raises(ValueError):
        m.grade(m.RunState(frozenset({"E1"}), "C", None))


# ---------------------------------------------------------------------------
# v2.1 熱身資料集 tram_log 與 R 實作向量
# ---------------------------------------------------------------------------

def test_tram_log_shape_and_late_count():
    rows = m.tram_log()
    assert len(rows) == 90
    assert [d for d, _ in rows] == list(range(1, 91))
    assert all(isinstance(x, F) and x >= 0 for _, x in rows)
    late = [d for d, x in rows if x >= 2]          # nrow(subset(tram_log, delay_min >= 2))
    assert len(late) == 2
    s = m.tram_summary(rows)
    assert s["n"] == 90 and s["late_count"] == 2
    assert s["ontime_rate"] == F(88, 90) and round(float(s["ontime_rate"]), 3) == 0.978
    assert s["max_delay"] == max(x for _, x in rows) and s["max_delay"] >= 2
    assert [s["late_day_1"], s["late_day_2"]] == late


def test_tram_log_deterministic_and_seed_sensitive():
    assert m.tram_log() == m.tram_log(20261119)
    assert m.tram_log(1) != m.tram_log()
    assert len([1 for _, x in m.tram_log(1) if x >= 2]) == 2   # 任何種子都恰好 2 個誤點日


def test_tram_values_are_exact_tenths():
    assert all((x * 10).denominator == 1 for _, x in m.tram_log())


def test_tram_summary_rejects_bad_input():
    with pytest.raises(ValueError):
        m.tram_summary([])
    with pytest.raises(ValueError):
        m.tram_summary([(1, F(-1, 10))])


def test_r_lab_vectors_exact():
    assert m.lr_vector("E1") == (F(2, 3), F(2, 3), F(2))
    assert m.lr_vector("E2") == (F(1, 6), F(9, 4), F(9, 4))
    assert m.lr_vector("E3") == (F(1, 7), F(3), F(3))
    assert m.lr_vector("E4") == (F(3, 17), F(17, 3), F(3, 17))
    assert m.joint_employ_vector() == (F(4, 29), F(22, 7), F(22, 7))
    with pytest.raises(ValueError):
        m.lr_vector("E9")


@pytest.mark.parametrize("model", m.MODELS)
def test_vector_posterior_matches_model(model):
    for key in ["E1", "E1+E2", "E1+E3", "E1+E2+E3", "E1+E4", "E1+E2+E4", "E1+E3+E4", "E1+E2+E3+E4"]:
        assert m.vector_posterior(m.parse_key(key), model) == m.posterior(m.parse_key(key), model=model)


def test_r_lab_first_chip_update_is_89_percent():
    prior = [F(1, 5), F(1, 5), F(3, 5)]
    w = [a * b for a, b in zip(prior, m.lr_vector("E4"))]
    post = [x / sum(w) for x in w]
    assert round(float(post[1]), 2) == 0.89


def test_r_lab_dependent_vs_independent_coat():
    dep = m.vector_posterior({"E1", "E2", "E3"})
    ind = m.vector_posterior({"E1", "E2", "E3"}, "independent")
    assert round(float(dep["C"]), 3) == 0.742 and round(float(ind["C"]), 3) == 0.749
