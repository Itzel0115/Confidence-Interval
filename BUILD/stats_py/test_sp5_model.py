"""SP5《捷徑》／CH5 Python 參考模型單元測試（正常、邊界與失敗案例）。

狀態（2026-12-14，第二輪第一批之後；測試內容未改）：藍廳尾機率與概似比（test_blue_room_*、
test_poisson_binomial_edge）以及芬克天平固定數字（fink.post_*）對應的題目已移出遊戲主線，
留作歷史參考值的回歸測試；其餘測試對應的項目仍是現役。

執行：python -m pytest BUILD/stats_py/test_sp5_model.py -q
"""
import math

import numpy as np
import pytest

import sp5_model as m


@pytest.fixture(scope="module")
def truth():
    return m.build()


@pytest.fixture(scope="module")
def rows():
    return m.validation_rows()


# ---------------------------------------------------------------- 資料產生：與 CH4 逐列一致
def test_val_matches_sp4_rows(rows):
    sp4 = pytest.importorskip("sp4_model")
    ref = sp4.kestrel_validation()
    assert len(ref) == len(rows) == 600
    for a, b in zip(ref, rows):
        for k in m.FEATURES + ("label", "kestrel_score", "rank"):
            assert a[k] == b[k], (a["row"], k)


def test_seeds_and_shape(rows):
    assert m.SEED == 20261121 and m.AUX_SEED == 20261123
    assert sum(r["label"] for r in rows) == 300
    assert rows[247]["kestrel_score"] == 0.995 and rows[247]["rank"] == 1


def test_region_population_follows_validation_stream():
    val, reg = m.generate()
    assert len(reg["gt_kind"]) == 3500
    assert list(reg["gt_kind"]).count("officer") == 40
    assert list(reg["gt_kind"]).count("civil") == 80
    assert (reg["gv7_n"][40:120] >= 1).all()           # 公務員全部有 GV-7
    assert (reg["gv7_n"][120:] == 0).all()             # 一般旅客全部沒有


def test_excerpt_rows_match_canon(rows):
    r = {x["row"]: x for x in rows}
    assert r[94]["rank"] == 121 and r[94]["kestrel_score"] == 0.978 and r[94]["gv7_n"] == 3
    assert r[282]["rank"] == 279 and r[282]["kestrel_score"] == 0.613
    assert r[427]["rank"] == 280 and r[427]["kestrel_score"] == 0.136
    assert r[304]["rank"] == 574 and r[304]["kestrel_score"] == 0.019


# ---------------------------------------------------------------- label_src 與示範名單
def test_label_src_counts(truth):
    k = truth["kestrel"]
    assert (k["C"], k["C_gv"], k["P"], k["P_gv"]) == (46, 25, 254, 254)


def test_label_src_circular_auc(truth):
    k = truth["kestrel"]
    assert round(k["auc_C"], 3) == 0.823
    assert k["auc_P"] == 1.0
    assert (k["C_hit08"], k["P_hit08"]) == (25, 246)


def test_oscar_is_row_94_label_p(truth):
    o = truth["oscar"]
    assert (o["row"], o["rank"], o["score"], o["gv7_n"], o["label_src"]) == (94, 121, 0.978, 3, "P")
    assert o["demo_ref"] == "cd9d78c4" and o["key"] == "LIND|OSCAR|1972-06-02"


def test_demo_list_twenty_unique(truth):
    d = truth["demo"]
    assert len(d) == 20 and len({x["demo_ref"] for x in d}) == 20 and len({x["row"] for x in d}) == 20
    assert sum(x["label"] for x in d) == 12
    assert d[0]["row"] == 94
    assert all(x["kestrel_score"] >= 0.9 for x in d if x["label"] == 1)


# ---------------------------------------------------------------- CRC32
def test_crc_correct_key():
    assert m.crc_hex("LIND|OSCAR|1972-06-02") == "cd9d78c4"
    assert m.crc_hex("LIND|OSKAR|1983-06-02") == "81937fea"   # V2 舊鍵（已停用）


@pytest.mark.parametrize("case", ["swap", "lower", "slash", "dmy", "oskar", "space", "v2_canon"])
def test_crc_wrong_formats_zero_hits(truth, case):
    c = truth["crc"][case]
    assert c["hits"] == 0 and c["hex"] != "cd9d78c4"


def test_crc_padding_is_eight_hex():
    assert all(len(m.crc_hex(k)) == 8 for k in m.DECOYS)


# ---------------------------------------------------------------- R1 / R2 與消融
def test_r1_crosstab(truth):
    r = truth["r1"]
    assert (r["neg_gv"], r["neg_nogv"], r["pos_gv"], r["pos_nogv"]) == (0, 300, 279, 21)
    # 合約表寫 0.0363／0.9557；同一份 600 列實算為 0.0481／0.9550（以可重現值為準）
    assert round(r["mean_nogv"], 4) == 0.0481 and round(r["mean_gv"], 4) == 0.9550
    assert r["max_nogv"] == 0.136


def test_auc_and_confusion(truth):
    k = truth["kestrel"]
    assert round(k["auc"], 3) == 0.973
    assert (k["cm05"]["TP"], k["cm05"]["FP"], k["cm08"]["TP"], k["cm08"]["FP"]) == (279, 0, 271, 0)


def test_ablation_table(truth):
    a = truth["ablation"]
    assert len(a) == 128
    assert a[0]["auc"] == truth["kestrel"]["auc"]
    assert round(a[1]["auc"], 3) == 0.666                      # 只關 gv7_n
    assert all(abs(a[1 << j]["auc"] - a[0]["auc"]) < 0.02 for j in range(1, 7))  # 其餘單欄幾乎不動


def test_r2_simple_lm(truth):
    r = truth["r2"]
    assert r["n_mid"] == 584 and r["r2"] > 0.90 and r["slope"] > 2


def test_imp_canon(truth):
    imp = {x["feature"]: x["perm_drop"] for x in truth["imp"]}
    assert imp["gv7_n"] == 0.458 and max(v for k, v in imp.items() if k != "gv7_n") <= 0.009


# ---------------------------------------------------------------- 仿製品與克羅爾
def test_mimic_coefficients(truth):
    c = truth["mimic"]["coef"]
    for k, v in {"intercept": -4.600, "gv7_1": 4.400, "gv7_2": 5.600, "gv7_3p": 6.800, "trips_12m": 0.100,
                 "oneway_ratio": 1.501, "pay_corp": 0.799, "lead_days": -0.050, "refund_rate": 0.005, "loyalty": 0.000}.items():
        assert round(c[k], 3) == pytest.approx(v, abs=1e-9), k
    assert round(truth["mimic"]["mae"], 4) == 0.0003


def test_kroll_zero_to_three(truth):
    assert [round(v, 3) for v in truth["kroll"]["mimic"]] == [0.006, 0.321, 0.611, 0.839]
    assert [round(v, 3) for v in truth["kroll"]["true"]] == [0.006, 0.321, 0.611, 0.839]
    assert truth["kroll"]["cross_at"] == 3


def test_linear_mimic_failure(truth):
    ml = truth["mimic_linear"]
    assert round(ml["mae"], 3) == 0.071
    assert ml["kroll"][3] < 0.5                                  # 線性錯誤仿製：三筆也過不了門檻


# ---------------------------------------------------------------- R3 港區
def test_region_ppv(truth):
    r = truth["region"]
    assert (r["holders"], r["ours_hold"], r["civil_hold"]) == (119, 39, 80)
    assert (r["flagged"], r["flag_ours"], r["flag_civil"], r["flag_traveler"]) == (113, 39, 74, 0)
    assert round(r["ppv"], 3) == 0.345 and r["sens_ours"] == 39 / 40
    assert len(truth["region_gv7"]) == 119


# ---------------------------------------------------------------- R4 藍廳
def test_blue_room_tail_and_lr(truth):
    b = truth["blue"]
    assert b["wins"] == 9 and round(b["exp_wins"], 3) == 4.038
    assert round(b["tail"], 6) == 0.003718 and round(b["p_eq9"], 5) == 0.00321
    assert round(b["lr"], 2) == 24.80 and round(b["naive"], 4) == 0.0730


def test_blue_room_cumulative(truth):
    b = truth["blue"]
    assert round(b["cum_tail"][1], 3) == 0.585 and round(b["cum_tail"][8], 4) == 0.0085
    assert round(b["cum_lr"][7], 2) == 9.31 and round(b["cum_lr"][9], 2) == 12.30


def test_blue_room_lr_reversed_failure(truth):
    assert round(truth["blue"]["lr_flipped"], 3) == 0.040


def test_main_hall_control(truth):
    b = truth["blue"]
    assert (len(b["main_p"]), b["main_wins"]) == (21, 11)
    assert round(b["main_exp"], 2) == 10.41 and round(b["main_tail"], 3) == 0.484


def test_poisson_binomial_edge():
    assert m.poisson_binomial([]) == [1.0]
    assert m.tail([0.5] * 12, 9) == pytest.approx(m.binom_upper(12, 9))
    assert sum(m.poisson_binomial([0.1, 0.7, 0.3])) == pytest.approx(1.0)


# ---------------------------------------------------------------- R5 芬克
def test_fink_posterior(truth):
    f = truth["fink"]
    assert round(f["post_all"], 4) == 0.0172
    assert (round(f["post_no1"], 4), round(f["post_no2"], 4), round(f["post_no3"], 4)) == (0.0952, 0.0221, 0.0526)
    assert f["post_no1"] < 0.10


def test_fink_ev4(truth):
    f = truth["fink"]
    assert round(f["post_four"], 4) == 0.0146 and round(f["post4_no1"], 4) == 0.0814


def test_fink_flipped_failure(truth):
    assert round(truth["fink"]["post_flipped"], 3) == 0.913


def test_fink_prior_breakeven(truth):
    assert 0.72 < truth["fink"]["prior_breakeven"] < 0.74


# ---------------------------------------------------------------- PARTIAL 截斷
def test_partial_266(truth):
    p = truth["partial"]["p266"]
    assert (p["pos"], p["neg"], p["gv_any"], p["g1"], p["g2"], p["g3p"]) == (266, 0, 266, 11, 75, 180)
    assert p["mimic_n"] == 255 and round(p["r2"], 4) == 0.9996
    assert round(p["coef"]["g1_base"], 3) == -0.206 and round(p["coef"]["g2_rel"], 3) == 1.199 and round(p["coef"]["g3p_rel"], 3) == 2.400
    assert round(p["lower_g1"], 3) == 0.522 and p["lower_g1"] > 0.136
    assert round(p["other_range"], 2) == 1.41 and round(p["kroll3"], 3) == 0.839
    assert (p["C"], p["P"], p["demo_pos"]) == (25, 241, 12)


def test_partial_cliff_weight(truth):
    assert round(truth["partial"]["cliff_weight"], 2) == 6.57


def test_partial_200_and_400(truth):
    p2, p4 = truth["partial"]["p200"], truth["partial"]["p400"]
    assert p2["g1"] == 0 and p2["g2"] == 27 and p2["g3p"] == 173
    assert p4["neg"] == 112 and p4["neg_gv"] == 0
    assert round(p4["coef"]["intercept"], 3) == -4.603 and round(p4["mimic_ablation_auc"], 3) == 0.666


# ---------------------------------------------------------------- 第二輪 R1、R2：照第四章抓到的列數
CAPTURE_REF = {600: (0.948, 0.033, 300), 450: (0.947, 0.002, 157), 300: (0.849, 0.018, 17), 280: (0.734, 0.055, 1),
               266: (0.671, 0.039, 0), 230: (0.488, 0.042, 0), 200: (0.325, 0.088, 0)}


@pytest.mark.parametrize("n", sorted(CAPTURE_REF))
def test_capture_r1_r2(truth, n):
    c = truth["capture"][str(n)]
    gv, trip, neg = CAPTURE_REF[n]
    assert round(c["r2_gv7"], 3) == gv and round(c["r2_trip"], 3) == trip
    assert c["neg"] == neg and c["neg_gv"] == 0 and c["used"] == n
    assert c["neg"] + c["pos"] == n and c["pos_gv"] + c["pos_nogv"] == c["pos"]
    assert c["r2_gv7"] > c["r2_trip"]


def test_capture_full_matches_r1(truth):
    c, r1 = truth["capture"]["600"], truth["r1"]
    assert (c["neg_gv"], c["neg_nogv"], c["pos_gv"], c["pos_nogv"]) == (r1["neg_gv"], r1["neg_nogv"], r1["pos_gv"], r1["pos_nogv"])


def test_capture_under_200_uses_200(rows):
    a, b = m.capture_compare(rows, 120), m.capture_compare(rows, 200)
    assert a["used"] == 200 and a["n"] == 120
    assert a["r2_gv7"] == b["r2_gv7"] and a["r2_trip"] == b["r2_trip"]
    # 不退回 200 列的話，150 列時 GV-7 反而解釋得比出差次數少（退路的理由）
    ranked = sorted(rows, key=lambda r: int(r["rank"]))[:150]
    s = np.array([float(r["kestrel_score"]) for r in ranked])
    mid = (s > 0.01) & (s < 0.99)
    ls = np.log(s[mid] / (1 - s[mid]))
    def r2(x):
        return m.ols(np.column_stack([np.ones(int(mid.sum())), x]), ls)[1]
    g = np.minimum(np.array([int(r["gv7_n"]) for r in ranked])[mid], 3).astype(float)
    tr = np.array([float(r["trips_12m"]) for r in ranked])[mid]
    assert r2(g) < r2(tr)


# ---------------------------------------------------------------- AUC 邊界
def test_auc_all_equal_and_hand_example(truth):
    assert m.auc([0.5] * 10, [0.5] * 10) == 0.5
    assert round(truth["kestrel"]["hand6"], 3) == 0.889


def test_check_table_size(truth):
    rows = m.check_rows(truth)
    assert len(rows) >= 100
    assert all(math.isfinite(v) for _, _, v in rows)
    assert len({(a, b) for a, b, _ in rows}) == len(rows)


def test_outputs_written(tmp_path, truth):
    assert all(isinstance(r[11], str) for r in truth["rows"])
    assert np.isclose(sum(r[9] for r in truth["rows"] if r[8] == 1) / 300, np.mean([r["kestrel_score"] for r in m.validation_rows()[:300]]))
