"""SP4《假博士與夜車》＋《船內脫逃與港區追逐》／CH4《兩位阿爾托博士》精確統計模型（Python 真理層）。

全程純合成規則資料（PROJECT_BOARD F6：不使用 UCI 單車檔；雨天倍率 M = 1.30、S = 1.50 為世界設定值）。

- 紅隼 600 列驗證集：numpy.random.default_rng(20261121) 逐欄批次抽樣（V2 SP5 §3.4 canon 產生器逐字沿用），
  GT §4.1 logit；AUC 0.9729、門檻 0.5／0.8 混淆矩陣、ROC、十區間校準、Brier、ECE、個案卡、分數斷崖。
- N37 夜車：瓦恩／倫德（時刻表模型、趨勢調整、τ = 3）／中央站預測表與殘差診斷（R2）。
- 保險情境（R1／R3）：0／300 單尾 95% 上界、所需負例、漏報成本差、最壞誤報上限、PPV、損益兩平。
- 子午線號 39 格 61 邊 HMM：轉移矩陣、精確前向濾波、P1–P4 路線風險、收斂模式。
- 20 秒斷訊貝氏後驗（R4）。
- 港區 10 節點 16 路段對數常態模型、開合橋固定格點 Simpson 積分（R5）、到達時間賽跑、固定種子重播、
  LIVE 模式蒙地卡羅與各決策點條件蒙地卡羅（1,000 點分布條）。
- SP4A 說明會狀態機（Phase H 評級；V01–V13、D01–D05）與 SP4B 習慣計數。

執行本檔即產出：
  BUILD/game/public/data/sp4_truth.json、BUILD/stats_py/sp4_py_check.csv、
  BUILD/stats_r/kestrel_val600.csv、BUILD/stats_r/sp4_ref_inputs.csv
"""
from __future__ import annotations

import csv
import json
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Dict, List, Optional, Sequence, Tuple

import numpy as np

SEED = 20261121
Z95 = 1.6448536269514722  # qnorm(0.95)


def pnorm(x: float, mean: float = 0.0, sd: float = 1.0, lower: bool = True) -> float:
    z = (x - mean) / sd
    return 0.5 * math.erfc(-z / math.sqrt(2.0)) if lower else 0.5 * math.erfc(z / math.sqrt(2.0))


def dnorm(x: float, mean: float = 0.0, sd: float = 1.0) -> float:
    z = (x - mean) / sd
    return math.exp(-0.5 * z * z) / (sd * math.sqrt(2.0 * math.pi))


def plnorm(q: float, meanlog: float, sdlog: float, lower: bool = True) -> float:
    if q <= 0:
        return 0.0 if lower else 1.0
    return pnorm(math.log(q), meanlog, sdlog, lower)


def dlnorm(x: float, meanlog: float, sdlog: float) -> float:
    if x <= 0:
        return 0.0
    return dnorm(math.log(x), meanlog, sdlog) / x


def hhmm(minutes_after_21: float) -> str:
    """21:00 起算的分鐘 → HH:MM（四捨五入到分）。"""
    tot = int(round(minutes_after_21)) + 21 * 60
    return f"{tot // 60:02d}:{tot % 60:02d}"


def hhmmss(sec_after_21: float) -> str:
    tot = int(round(sec_after_21)) + 21 * 3600
    return f"{tot // 3600:02d}:{(tot // 60) % 60:02d}:{tot % 60:02d}"


# ============================================================================= 1. 紅隼驗證集
FEATURES = ("gv7_n", "trips_12m", "oneway_ratio", "pay_corp", "lead_days", "refund_rate", "loyalty")


def kestrel_logit(d: Dict[str, np.ndarray]) -> np.ndarray:
    return (-4.6 + 3.2 * (d["gv7_n"] >= 1) + 1.2 * np.minimum(d["gv7_n"], 3) + 0.10 * d["trips_12m"]
            + 1.5 * d["oneway_ratio"] + 0.8 * d["pay_corp"] - 0.05 * d["lead_days"])


def _make(rng: np.random.Generator, n: int, kind: str) -> Dict[str, np.ndarray]:
    """V2 SP5 §3.4 canon 產生器（欄位產生順序即亂數取用順序，每欄一次抽 n 個）。"""
    d: Dict[str, np.ndarray] = {}
    if kind == "officer":
        d["gv7_n"] = np.where(rng.random(n) < 0.93, 1 + rng.poisson(2.2, n), 0)
        d["trips_12m"] = rng.poisson(10, n)
        d["oneway_ratio"] = np.round(rng.beta(3, 7, n), 2)
        d["pay_corp"] = (rng.random(n) < 0.95).astype(int)
        d["lead_days"] = np.round(rng.lognormal(np.log(7), 0.6, n)).astype(int)
    else:
        d["gv7_n"] = np.zeros(n, dtype=int)
        d["trips_12m"] = rng.poisson(9, n)
        d["oneway_ratio"] = np.round(rng.beta(2.6, 7.4, n), 2)
        d["pay_corp"] = (rng.random(n) < 0.85).astype(int)
        d["lead_days"] = np.round(rng.lognormal(np.log(8), 0.6, n)).astype(int)
    d["refund_rate"] = np.round(rng.beta(1, 9, n), 2)
    d["loyalty"] = (rng.random(n) < 0.4).astype(int)
    return d


def kestrel_validation() -> List[Dict[str, object]]:
    rng = np.random.default_rng(SEED)
    a = _make(rng, 300, "officer")
    b = _make(rng, 300, "traveler")
    d = {k: np.concatenate([a[k], b[k]]) for k in a}
    score = np.round(1.0 / (1.0 + np.exp(-kestrel_logit(d))), 3)
    rows: List[Dict[str, object]] = []
    for i in range(600):
        r: Dict[str, object] = {"row": i + 1}
        for k in FEATURES:
            v = d[k][i]
            r[k] = float(v) if k in ("oneway_ratio", "refund_rate") else int(v)
        r["label"] = 1 if i < 300 else 0
        r["kestrel_score"] = float(score[i])
        r["gt_kind"] = "officer" if i < 300 else "traveler"
        rows.append(r)
    order = sorted(range(600), key=lambda i: (-float(rows[i]["kestrel_score"]), i))  # type: ignore[arg-type]
    for rank, i in enumerate(order, start=1):
        rows[i]["rank"] = rank
    return rows


def auc(pos: Sequence[float], neg: Sequence[float]) -> float:
    """Mann–Whitney AUC（同分算一半），精確整數計數。"""
    s = 0.0
    for p in pos:
        for q in neg:
            s += 1.0 if p > q else (0.5 if p == q else 0.0)
    return s / (len(pos) * len(neg))


def confusion(rows: List[Dict[str, object]], thr: float) -> Dict[str, float]:
    tp = sum(1 for r in rows if r["label"] == 1 and r["kestrel_score"] >= thr)  # type: ignore[operator]
    fp = sum(1 for r in rows if r["label"] == 0 and r["kestrel_score"] >= thr)  # type: ignore[operator]
    fn = 300 - tp
    tn = 300 - fp
    return {"thr": thr, "TP": tp, "FN": fn, "FP": fp, "TN": tn, "sens": tp / 300, "spec": tn / 300,
            "ppv": tp / (tp + fp) if tp + fp else 0.0, "acc": (tp + tn) / 600}


def roc_points(rows: List[Dict[str, object]]) -> List[Dict[str, float]]:
    thr = sorted({float(r["kestrel_score"]) for r in rows}, reverse=True)  # type: ignore[arg-type]
    pts = [{"thr": 1.0, "fpr": 0.0, "tpr": 0.0}]
    for t in thr:
        c = confusion(rows, t)
        pts.append({"thr": t, "fpr": c["FP"] / 300, "tpr": c["TP"] / 300})
    return pts


def calibration(rows: List[Dict[str, object]]) -> List[Dict[str, object]]:
    out = []
    for k in range(10):
        lo, hi = k / 10, (k + 1) / 10
        sel = [r for r in rows if lo <= r["kestrel_score"] < hi or (k == 9 and r["kestrel_score"] == 1.0)]  # type: ignore[operator]
        n = len(sel)
        pos = sum(int(r["label"]) for r in sel)  # type: ignore[arg-type]
        ms = sum(float(r["kestrel_score"]) for r in sel) / n if n else None  # type: ignore[arg-type]
        out.append({"bin": k + 1, "lo": lo, "hi": hi, "n": n, "pos": pos, "mean_score": ms, "obs_rate": pos / n if n else None})
    return out


def kestrel_summary(rows: List[Dict[str, object]]) -> Dict[str, object]:
    s = [float(r["kestrel_score"]) for r in rows]  # type: ignore[arg-type]
    y = [int(r["label"]) for r in rows]  # type: ignore[arg-type]
    pos = s[:300]
    neg = s[300:]
    gv0 = [float(r["kestrel_score"]) for r in rows[:300] if r["gv7_n"] == 0]  # type: ignore[arg-type]
    abl = {k: np.array([r[k] for r in rows]) for k in FEATURES}
    abl["gv7_n"] = np.zeros(600, dtype=int)
    s_abl = list(np.round(1 / (1 + np.exp(-kestrel_logit(abl))), 3))
    cal = calibration(rows)
    brier = sum((a - b) ** 2 for a, b in zip(s, y)) / 600
    ece = sum(c["n"] / 600 * abs(float(c["mean_score"]) - float(c["obs_rate"])) for c in cal if c["n"])  # type: ignore[arg-type]
    ranked = sorted(rows, key=lambda r: int(r["rank"]))  # type: ignore[arg-type]
    sc = [float(r["kestrel_score"]) for r in ranked]  # type: ignore[arg-type]
    gaps = [sc[i] - sc[i + 1] for i in range(599)]
    gi = max(range(599), key=lambda i: gaps[i])
    cases = []
    for row_id, card in ((248, "K-248"), (55, "K-055"), (336, "N-336")):
        r = rows[row_id - 1]
        cases.append({"card": card, "row": row_id, "trips_12m": r["trips_12m"], "oneway_ratio": r["oneway_ratio"],
                      "pay_corp": r["pay_corp"], "lead_days": r["lead_days"], "refund_rate": r["refund_rate"],
                      "score": r["kestrel_score"], "label": r["label"], "gv7_n": r["gv7_n"], "loyalty": r["loyalty"]})
    pts = roc_points(rows)
    key_thr = (0.613, 0.076, 0.073, 0.063, 0.047, 0.005)
    key = [pts[0]] + [p for p in pts if p["thr"] in key_thr]
    return {
        "auc": auc(pos, neg), "auc_gv0_vs_neg": auc(gv0, neg), "n_gv0_pos": len(gv0),
        "auc_ablation": auc([float(v) for v in s_abl[:300]], [float(v) for v in s_abl[300:]]),
        "cm05": confusion(rows, 0.5), "cm08": confusion(rows, 0.8),
        "calibration": cal, "brier": brier, "ece": ece,
        "cliff": {"rank_hi": gi + 1, "score_hi": sc[gi], "row_hi": int(ranked[gi]["row"]),  # type: ignore[arg-type]
                  "rank_lo": gi + 2, "score_lo": sc[gi + 1], "row_lo": int(ranked[gi + 1]["row"]), "gap": gaps[gi]},  # type: ignore[arg-type]
        "pos_gv_min": min(float(r["kestrel_score"]) for r in rows[:300] if r["gv7_n"] >= 1),  # type: ignore[arg-type]
        "neg_max": max(neg), "neg_min": min(neg), "n_pos_gv": sum(1 for r in rows[:300] if r["gv7_n"] >= 1),  # type: ignore[operator]
        "cases": cases, "roc_n": len(pts), "roc_key": key, "roc": pts,
        "cv_auc_fixed": 0.968,
    }


def cv_auc_gb(rows: List[Dict[str, object]]) -> Optional[float]:
    """S6「外部驗證 0.968」＝替代模型（梯度提升）五折交叉驗證 AUC；scikit-learn 存在時才重算。"""
    try:
        from sklearn.ensemble import GradientBoostingClassifier
        from sklearn.metrics import roc_auc_score
        from sklearn.model_selection import StratifiedKFold, cross_val_predict
    except Exception:  # pragma: no cover
        return None
    X = np.array([[r[k] for k in FEATURES] for r in rows], dtype=float)
    y = np.array([r["label"] for r in rows])
    p = cross_val_predict(GradientBoostingClassifier(random_state=0), X, y,
                          cv=StratifiedKFold(5, shuffle=True, random_state=1), method="predict_proba")[:, 1]
    return float(roc_auc_score(y, p))


def capture_scan(rows: List[Dict[str, object]], n_rows: int) -> Dict[str, object]:
    """R6：擷取到的前 n_rows 列（投影依分數由高到低）→ 0.2–0.6 人數與最大相鄰斷層。"""
    ranked = sorted(rows, key=lambda r: int(r["rank"]))[:n_rows]  # type: ignore[arg-type]
    sc = [float(r["kestrel_score"]) for r in ranked]  # type: ignore[arg-type]
    mid = sum(1 for v in sc if 0.2 <= v < 0.6)
    gaps = [abs(sc[i + 1] - sc[i]) for i in range(len(sc) - 1)]
    gi = max(range(len(gaps)), key=lambda i: gaps[i]) if gaps else 0
    hist = [sum(1 for v in sc if (k / 10 <= v < (k + 1) / 10) or (k == 9 and v == 1.0)) for k in range(10)]
    return {"n": n_rows, "mid_cnt": mid, "max_gap": max(gaps) if gaps else 0.0, "gap_at": gi + 1,
            "min_score": min(sc), "max_score": max(sc), "hist": hist}


# ============================================================================= 2. N37 夜車
SCHED = [("布倫霍爾特", "18:05", 52), ("凱瑟", "19:10", 47), ("瓦恩", "20:05", 36), ("倫德", "20:50", 26), ("中央車站", "21:30", 17)]
MU_SEG, SD_SEG, TAXI, SD_TAXI, WALK_LIB, WALK_GANG = -4.0, 5.0, 12.0, 3.0, 4.0, 1.0
ARR_SCHED = 21 * 60 + 30  # 21:30（分鐘，自 00:00）
T2205 = 22 * 60 + 5
T2158 = 21 * 60 + 58


def forecast(late: float, remaining: int, mode: str = "model", obs: Sequence[float] = (), tau: Optional[float] = None,
             known_arrival: Optional[float] = None) -> Dict[str, float]:
    """X6：到站／圖書室／舷梯預測。late 為最新已知晚點；remaining 為剩餘段數。"""
    if known_arrival is not None:
        arr, var = known_arrival, 0.0
    else:
        if mode == "model":
            mu, var = late + remaining * MU_SEG, remaining * SD_SEG ** 2
        elif mode == "trend":
            n = len(obs)
            xb = sum(obs) / n
            mu, var = late + remaining * xb, remaining * SD_SEG ** 2 + remaining ** 2 * SD_SEG ** 2 / n
        elif mode == "bayes":
            n = len(obs)
            prec = 1 / tau ** 2 + n / SD_SEG ** 2  # type: ignore[operator]
            mpost = (MU_SEG / tau ** 2 + sum(obs) / SD_SEG ** 2) / prec  # type: ignore[operator]
            mu, var = late + remaining * mpost, remaining * SD_SEG ** 2 + remaining ** 2 / prec
        else:
            raise ValueError(mode)
        arr = ARR_SCHED + mu
    sd_arr = math.sqrt(var)
    sd_lib = math.sqrt(var + SD_TAXI ** 2)
    lib = arr + TAXI + WALK_LIB
    gang = arr + TAXI + WALK_GANG
    return {"arr": arr, "sd_arr": sd_arr, "lib": lib, "sd_lib": sd_lib, "lo90": lib - Z95 * sd_lib, "hi90": lib + Z95 * sd_lib,
            "p2205": pnorm(T2205, lib, sd_lib), "gang": gang, "gang_lo90": gang - Z95 * sd_lib, "gang_hi90": gang + Z95 * sd_lib,
            "p_gang_2158": pnorm(T2158, gang, sd_lib)}


def train_tables() -> Dict[str, object]:
    deltas = [SCHED[i + 1][2] - SCHED[i][2] for i in range(4)]  # −5, −11, −10, −9
    resid = [d - MU_SEG for d in deltas]
    tab = {
        "brunn_model": forecast(52, 4, "model"),
        "kaiser_model": forecast(47, 3, "model"),
        "vaern_model": forecast(36, 2, "model"),
        "vaern_trend": forecast(36, 2, "trend", deltas[:2]),
        "lund_model": forecast(26, 1, "model"),
        "lund_trend": forecast(26, 1, "trend", deltas[:3]),
        "lund_tau3": forecast(26, 1, "bayes", deltas[:3], tau=3.0),
        "central_known": forecast(17, 0, known_arrival=ARR_SCHED + 17),
    }
    obs3 = deltas[:3]
    xb = sum(obs3) / 3
    sd3 = math.sqrt(sum((x - xb) ** 2 for x in obs3) / 2)
    rbar = sum(resid[:3]) / 3
    diag = {"deltas": deltas, "resid": resid, "mean_delta3": xb, "sample_sd3": sd3, "mean_resid3": rbar,
            "z_resid3": rbar / (SD_SEG / math.sqrt(3)), "p_one_sided": pnorm(rbar / (SD_SEG / math.sqrt(3))),
            "p_all_neg3": 0.125, "tau3_post_mean": (MU_SEG / 9 + sum(obs3) / 25) / (1 / 9 + 3 / 25)}
    stations = [{"station": s, "sched": t, "late": late, "delta": (None if i == 0 else deltas[i - 1]),
                 "resid": (None if i == 0 else resid[i - 1])} for i, (s, t, late) in enumerate(SCHED)]
    return {"forecasts": tab, "diag": diag, "stations": stations}


def r2_values() -> Dict[str, float]:
    delta = [-5.0, -11.0, -10.0]
    late_lund, sd_seg, sd_taxi = 26.0, 5.0, 3.0
    d_bar = sum(delta) / len(delta)
    lib_mean = 21 * 60 + 30 + late_lund + d_bar + 12 + 4
    sd_lib = math.sqrt(sd_seg ** 2 + sd_seg ** 2 / len(delta) + sd_taxi ** 2)
    p_2205 = pnorm(22 * 60 + 5, lib_mean, sd_lib)
    sched_mean = 21 * 60 + 30 + late_lund - 4 + 16
    sched_sd = math.sqrt(sd_seg ** 2 + sd_taxi ** 2)
    return {"d_bar": d_bar, "lib_mean": lib_mean, "sd_lib": sd_lib, "p_2205": p_2205,
            "sched_mean": sched_mean, "sched_sd": sched_sd, "p_2205_sched": pnorm(22 * 60 + 5, sched_mean, sched_sd),
            "sd_lib_no_n": math.sqrt(sd_seg ** 2 + sd_seg ** 2 + sd_taxi ** 2), "sd_lib_no_taxi": math.sqrt(sd_seg ** 2 + sd_seg ** 2 / 3),
            **r2_game_values()}


def r2_game_values() -> Dict[str, float]:
    """第二輪 R2（製作人 12/18 選甲，CH4_spec 場二頁尾）：時間寫成 21:00 之後幾分鐘，pnorm 問散會前趕到的機率、qnorm 問最早幾點到登船口。"""
    back = [5.0, 11.0, 10.0]
    back_mean = sum(back) / len(back)
    arrive = 30 + 26 - back_mean
    gang, lib = arrive + 13, arrive + 16
    sd_all = math.sqrt(5 ** 2 + 5 ** 2 / 3 + 3 ** 2)
    # 照過去的紀錄：最後一段只追回 4 分鐘，平均沒有不確定
    old_gang = 30 + 26 - 4 + 13
    old_sd = math.sqrt(5 ** 2 + 3 ** 2)
    return {"back_mean": back_mean, "arrive": arrive, "gang": gang, "lib": lib, "sd_all": sd_all,
            "p_before": pnorm(65, lib, sd_all), "earliest": gang - Z95 * sd_all,
            "old_p_before": pnorm(65, old_gang + 3, old_sd), "old_earliest": old_gang - Z95 * old_sd}


# ============================================================================= 3. 保險情境（R1／R3）
INS = {"N": 10000, "pi": 0.005, "sens05": 0.930, "sens08": 0.903, "c_fn": 120.0, "c_fp": 1.5, "n_neg": 300, "alpha": 0.05, "claim": 0.002}


def r1_values() -> Dict[str, float]:
    n, a, cl = INS["n_neg"], INS["alpha"], INS["claim"]
    p_upper = 1 - a ** (1 / n)
    n_need = math.ceil(math.log(a) / math.log(1 - cl))
    # 第二輪 R1（CH4_spec 場二頁尾）：三個誤報率下 300 人都沒被誤報的機會；1 到 2000 人一整排，第一個夠的人數
    n_which = next(k for k in range(1, 2001) if (1 - cl) ** k <= a)
    return {"p_upper": p_upper, "n_need": n_need, "n_need_raw": math.log(a) / math.log(1 - cl), "rule_of_three": 3 / n,
            "cp_upper_two_sided": 1 - 0.025 ** (1 / n),
            "try_002": (1 - 0.002) ** n, "try_005": (1 - 0.005) ** n, "try_010": (1 - 0.01) ** n, "n_need_which": n_which}


def r3_values() -> Dict[str, float]:
    N, pi = INS["N"], INS["pi"]
    pu = r1_values()["p_upper"]
    pos, neg = N * pi, N * (1 - pi)
    tp05, tp08 = pos * INS["sens05"], pos * INS["sens08"]
    fn05, fn08 = pos - tp05, pos - tp08
    diff_fn = (fn08 - fn05) * INS["c_fn"]
    max_fp = neg * pu * INS["c_fp"]
    fp_claim = neg * INS["claim"]
    exact_sens08 = 271 / 300
    return {"pos": pos, "neg": neg, "tp_05": tp05, "tp_08": tp08, "fn_05": fn05, "fn_08": fn08, "diff_fn": diff_fn,
            "max_fp": max_fp, "margin": diff_fn - max_fp, "ppv_claim": tp05 / (tp05 + fp_claim), "ppv_worst": tp05 / (tp05 + neg * pu),
            "fp_claim": fp_claim, "fp_worst": neg * pu, "breakeven_fpr": diff_fn / (neg * INS["c_fp"]),
            "cost05_claim": fn05 * INS["c_fn"] + fp_claim * INS["c_fp"], "cost05_worst": fn05 * INS["c_fn"] + neg * pu * INS["c_fp"],
            "diff_fn_exact": (pos * (1 - exact_sens08) - fn05) * INS["c_fn"],
            "breakeven_exact": (pos * (1 - exact_sens08) - fn05) * INS["c_fn"] / (neg * INS["c_fp"]),
            "recal_097": (0.97 / 0.03) * (pi / (1 - pi)) / (1 + (0.97 / 0.03) * (pi / (1 - pi)))}


def r1_curve() -> List[Dict[str, float]]:
    return [{"n": n, "upper": 1 - 0.05 ** (1 / n)} for n in range(100, 1801, 50)]


def r3_curve() -> List[Dict[str, float]]:
    v = r3_values()
    out = []
    for k in range(0, 41):
        f = k * 0.0005
        out.append({"fpr": f, "cost05": v["fn_05"] * INS["c_fn"] + v["neg"] * f * INS["c_fp"], "cost08": v["fn_08"] * INS["c_fn"]})
    return out


# ============================================================================= 4. 子午線號 HMM
PURSUERS = ("ring", "flat", "scarf", "glove")
PURSUER_ZH = {"ring": "戒指", "flat": "平頭", "scarf": "圍巾", "glove": "灰手套"}
W_LANE = {"P": 1.0, "X": 0.6, "C": 0.3}
DET_LANE = {"P": 0.5, "X": 0.8, "C": 0.9}


def ship_nodes() -> List[str]:
    out = [f"{d}P{s}" for d in range(4, 9) for s in "FMA"]
    out += [f"{d}C{s}" for d in range(2, 9) for s in "FMA"]
    return out + ["6X", "5X", "3X"]


def ship_edges() -> List[Tuple[str, str]]:
    E: List[Tuple[str, str]] = []

    def add(a: str, b: str) -> None:
        E.append((a, b))
    for d in range(4, 9):
        add(f"{d}PF", f"{d}PM"); add(f"{d}PM", f"{d}PA")
    for d in range(2, 9):
        add(f"{d}CF", f"{d}CM"); add(f"{d}CM", f"{d}CA")
    for d in range(4, 8):
        add(f"{d}PM", f"{d + 1}PM")
    for d in range(2, 8):
        add(f"{d}CF", f"{d + 1}CF"); add(f"{d}CA", f"{d + 1}CA")
    for d in range(4, 9):
        for s in "FMA":
            add(f"{d}P{s}", f"{d}C{s}")
    add("6X", "6PM")
    for s in "FMA":
        add("5X", f"5P{s}")
    add("3X", "3CA"); add("3X", "5X")
    return E


NODES = ship_nodes()
EDGES = ship_edges()
IDX = {n: i for i, n in enumerate(NODES)}
NB: Dict[str, List[str]] = {n: [] for n in NODES}
for _a, _b in EDGES:
    NB[_a].append(_b)
    NB[_b].append(_a)


def lane(n: str) -> str:
    return "X" if n.endswith("X") else n[1]


def trans_matrix() -> np.ndarray:
    T = np.zeros((39, 39))
    for n in NODES:
        w = {n: 1.0}
        for j in NB[n]:
            w[j] = W_LANE[lane(j)]
        tot = sum(w.values())
        for j, v in w.items():
            T[IDX[n], IDX[j]] = v / tot
    return T


TM = trans_matrix()


def bfs_dist(src: str) -> Dict[str, int]:
    dist = {src: 0}
    q = [src]
    while q:
        x = q.pop(0)
        for y in NB[x]:
            if y not in dist:
                dist[y] = dist[x] + 1
                q.append(y)
    return dist


def converge_row(node: str, target: str) -> Dict[str, float]:
    """收斂模式：往「與 target 最短距離變短」的鄰格權重 ×3。"""
    dt = bfs_dist(target)
    w = {node: 1.0}
    for j in NB[node]:
        w[j] = W_LANE[lane(j)] * (3.0 if dt[j] < dt[node] else 1.0)
    tot = sum(w.values())
    return {k: v / tot for k, v in w.items()}


def point(n: str) -> np.ndarray:
    v = np.zeros(39)
    v[IDX[n]] = 1.0
    return v


def push(b: np.ndarray, k: int = 1) -> np.ndarray:
    for _ in range(k):
        b = b @ TM
    return b


def visible_set(cell: str) -> List[str]:
    return [cell] + [j for j in NB[cell] if lane(j) == lane(cell) and j[0] == cell[0]]


def obs_neg(b: np.ndarray, cell: str) -> np.ndarray:
    b = b.copy()
    for c in visible_set(cell):
        b[IDX[c]] *= 0.1
    return b / b.sum()


def obs_report(b: np.ndarray, cell: str, acc: float) -> np.ndarray:
    L = np.zeros(39)
    L[IDX[cell]] = acc
    for j in NB[cell]:
        L[IDX[j]] = (1 - acc) / len(NB[cell])
    b = b * L
    return b / b.sum()


def obs_cctv(b: np.ndarray, cover: Sequence[str], seen: Optional[str]) -> np.ndarray:
    if seen is not None:
        return point(seen)
    b = b.copy()
    for c in cover:
        b[IDX[c]] *= 0.05
    return b / b.sum()


def route_risk(beliefs: Dict[str, np.ndarray], route: Sequence[str]) -> Dict[str, float]:
    out: Dict[str, float] = {}
    surv_all = 1.0
    for p, b0 in beliefs.items():
        b = b0.copy()
        for c in route:
            b = b @ TM
            b[IDX[c]] *= (1 - DET_LANE[lane(c)])
        out[p] = 1 - float(b.sum())
        surv_all *= float(b.sum())
    out["total"] = 1 - surv_all
    return out


RING_START = {0: "7PM", 1: "6PM", 2: "5PM"}
START = {"flat": "4PM", "scarf": "5PF", "glove": "6PA"}
GT_POS = {  # 追兵真實軌跡（step 0 = 21:58；EXIT_MARGIN = 2）
    "ring": ["5PM", "6PM", "7PM", "7PA", "7CA", "6CA", "5CA", "5PA", "5PM", "5PM", "4PM", "4PM", "4PM", "4PM", "4PM"],
    "flat": ["4PM", "4PM", "4PA", "4CA", "4CA", "5CA", "6CA", "7CA", "7PA", "7PM", "6PM", "5PM", "4PM", "4PM", "4PM"],
    "scarf": ["5PF", "5PF", "5PM", "5PM", "5PF", "5PM", "5PM", "5PM", "5PA", "5X", "5X", "5PA", "5PM", "4PM", "4PM"],
    "glove": ["6PA", "6PA", "6PA", "6PM", "5PM", "4PM", "4PM", "4PM", "4PM", "4PM", "4PM", "4PM", "4PM", "4PM", "4PM"],
}
CAMS = {"cam6": ("6PF", "6PM", "6PA"), "casino": ("5PF", "5PM", "5PA"), "deck5": ("5X",), "gangway": ("4PF", "4PM", "4PA")}
ROUTES = {
    "P1_staff": ("7CA", "6CA", "5CA"), "P1_public": ("7PM", "6PM", "5PM"),
    "P2_down": ("6CA", "5CA"), "P2_up": ("8CA", "8CA", "7CA", "6CA", "5CA"),
    "P3_casino": ("5PA", "5PA", "5X", "3X"), "P3_alley": ("5CM", "5CF", "4CF", "3CF"),
    "P4_supply": ("3CA", "2CA", "2CM"), "P4_gangway": ("3CA", "4CA", "4PA", "4PM"), "P4_pilot": ("5X", "5PM", "6PM", "6X"),
}


def gt_pos(p: str, step: int, margin: int = 2) -> str:
    if p == "ring" and step <= 1:
        return {0: ("7PM", "7PM"), 1: ("6PM", "7PM"), 2: ("5PM", "6PM")}[margin][step]
    return GT_POS[p][min(step, 14)]


def cam_seen(cam: str, step: int, margin: int = 2) -> Dict[str, Optional[str]]:
    cover = CAMS[cam]
    return {p: (gt_pos(p, step, margin) if gt_pos(p, step, margin) in cover else None) for p in PURSUERS}


def apply_cam(bs: Dict[str, np.ndarray], cam: str, step: int, margin: int = 2) -> Dict[str, np.ndarray]:
    seen = cam_seen(cam, step, margin)
    return {p: obs_cctv(b, CAMS[cam], seen[p]) for p, b in bs.items()}


def belief_p1(margin: int = 2) -> Dict[str, np.ndarray]:
    starts = dict(START, ring=RING_START[margin])
    bs = {}
    for p in PURSUERS:
        b = push(point(starts[p]), 2)
        b = obs_neg(b, "7PA")
        b = push(b)
        b = obs_neg(b, "7PA")
        if p == "ring":
            b = obs_report(b, "6PM", 0.8) if margin == 2 else obs_report(b, "7PM", 0.95)
        bs[p] = b
    return bs


def belief_p2(margin: int = 2) -> Dict[str, np.ndarray]:
    bs = {p: push(b) for p, b in belief_p1(margin).items()}
    bs["glove"] = obs_report(bs["glove"], "6PA", 0.8)
    if margin == 2:
        bs["ring"] = obs_report(bs["ring"], "7PM", 0.8)
    return bs


def belief_p3(margin: int = 2, casino_cam: bool = False, misdiag: bool = False) -> Dict[str, np.ndarray]:
    bs = {p: obs_neg(push(b), "6CA") for p, b in belief_p2(margin).items()}
    bs = {p: obs_neg(push(b), "5CA") for p, b in bs.items()}
    bs["flat"] = obs_report(bs["flat"], "4CA", 0.8)
    if casino_cam:
        bs = apply_cam(bs, "casino", 4, margin)
    if misdiag:  # 多停一分鐘：P3 延到 22:03
        bs = {p: obs_neg(push(b), "5CA") for p, b in bs.items()}
    return bs


def belief_p4(margin: int = 2, casino_cam: bool = False) -> Dict[str, np.ndarray]:
    bs = belief_p3(margin, casino_cam)
    for k, cell in enumerate(ROUTES["P3_casino"]):
        bs = {p: push(b) for p, b in bs.items()}
        if k == 0:
            bs["scarf"] = obs_report(bs["scarf"], "5PM", 0.95)
        bs = {p: obs_neg(b, cell) for p, b in bs.items()}
    return bs


def top_cells(b: np.ndarray, k: int = 5) -> List[Tuple[str, float]]:
    o = np.argsort(-b, kind="stable")[:k]
    return [(NODES[i], float(b[i])) for i in o]


def ship_tables() -> Dict[str, object]:
    out: Dict[str, object] = {}
    b1 = belief_p1()
    out["P1"] = {"staff": route_risk(b1, ROUTES["P1_staff"]), "public": route_risk(b1, ROUTES["P1_public"]),
                 "ring_6PM": float(b1["ring"][IDX["6PM"]])}
    for m in (1, 0):
        bm = belief_p1(m)
        out[f"P1_m{m}"] = {"staff": route_risk(bm, ROUTES["P1_staff"]), "public": route_risk(bm, ROUTES["P1_public"]),
                           "ring_7PM": float(bm["ring"][IDX["7PM"]])}
    pre = {p: push(b) for p, b in belief_p1().items()}
    b2 = belief_p2()
    out["P2"] = {"down": route_risk(b2, ROUTES["P2_down"]), "up": route_risk(b2, ROUTES["P2_up"]),
                 "glove_pre": {c: float(pre["glove"][IDX[c]]) for c in ("6PM", "6PA", "6PF", "5PM", "6CA")},
                 "glove_6PA": float(b2["glove"][IDX["6PA"]]), "glove_6PM": float(b2["glove"][IDX["6PM"]]),
                 "glove_6CA": float(b2["glove"][IDX["6CA"]]), "ring_7PM": float(b2["ring"][IDX["7PM"]])}
    b2m = belief_p2(1)
    out["P2_m1"] = {"down": route_risk(b2m, ROUTES["P2_down"]), "up": route_risk(b2m, ROUTES["P2_up"])}
    b3 = belief_p3()
    b3c = belief_p3(casino_cam=True)
    b3w = belief_p3(misdiag=True)
    out["P3"] = {"casino": route_risk(b3, ROUTES["P3_casino"]), "alley": route_risk(b3, ROUTES["P3_alley"]),
                 "casino_cam": route_risk(b3c, ROUTES["P3_casino"]), "alley_cam": route_risk(b3c, ROUTES["P3_alley"]),
                 "casino_misdiag": route_risk(b3w, ROUTES["P3_casino"]), "flat_4CA": float(b3["flat"][IDX["4CA"]])}
    b4 = belief_p4()
    b4g = apply_cam(b4, "gangway", 8)
    out["P4"] = {k: route_risk(b4, ROUTES[f"P4_{k}"]) for k in ("supply", "gangway", "pilot")}
    out["P4_cam"] = {k: route_risk(b4g, ROUTES[f"P4_{k}"]) for k in ("supply", "gangway", "pilot")}
    out["T_6PA"] = {c: float(TM[IDX["6PA"], IDX[c]]) for c in ("6PA", "6PM", "6CA")}
    out["T_6CA_stay"] = float(TM[IDX["6CA"], IDX["6CA"]])
    out["converge_6CA_5PA"] = converge_row("6CA", "5PA")["5CA"]
    # 範例一：灰手套一步更新
    g = b2["glove"]
    nxt = push(g)
    out["ex1_next_6CA"] = float(nxt[IDX["6CA"]])
    out["ex1_risk_6CA"] = float(nxt[IDX["6CA"]] * 0.9)
    return out


# ============================================================================= 5. 20 秒斷訊貝氏（R4）
DROP_PRIOR = (0.5, 0.3, 0.2)  # 艙壁、干擾、電池
DROP_LIK = {
    "audio": (0.90, 0.90, 0.95), "rssi": (0.85, 0.10, 0.10), "noise": (0.95, 0.05, 0.95),
    "ripple": (0.90, 0.90, 0.90), "wifi": (0.90, 0.15, 0.95), "batt": (0.95, 0.95, 0.10),
}
TELEMETRY = [  # 22:01:00 起每 2 秒：RSSI、雜訊底、音訊、電池、Wi-Fi 遺失
    (0, -62, -96, 1, 3.80, 1), (2, -63, -98, 1, 3.81, 0), (4, -66, -96, 1, 3.81, 1), (6, -72, -98, 1, 3.80, 0),
    (8, -79, -96, 1, 3.81, 1), (10, -85, -98, 0, 3.81, 0), (12, -88, -96, 0, 3.80, 1), (14, -89, -98, 0, 3.81, 0),
    (16, -90, -96, 0, 3.81, 1), (18, -89, -98, 0, 3.80, 0), (20, -91, -96, 0, 3.81, 1), (22, -90, -98, 0, 3.81, 0),
    (24, -89, -96, 0, 3.80, 1), (26, -90, -98, 0, 3.81, 0), (28, -88, -96, 0, 3.81, 1), (30, -63, -98, 1, 3.80, 0),
    (32, -62, -96, 1, 3.81, 1),
]


def drop_posterior(features: Sequence[str]) -> Tuple[float, float, float]:
    raw = list(DROP_PRIOR)
    for f in features:
        raw = [r * l for r, l in zip(raw, DROP_LIK[f])]
    s = sum(raw)
    return tuple(r / s for r in raw)  # type: ignore[return-value]


DROP_SETS = {
    "audio": ("audio",), "default": ("audio", "rssi"), "noise": ("audio", "rssi", "noise", "ripple"),
    "batt": ("audio", "rssi", "batt"), "wifi": ("audio", "rssi", "wifi"),
    "noise_batt": ("audio", "rssi", "noise", "ripple", "batt"), "noise_wifi": ("audio", "rssi", "noise", "ripple", "wifi"),
    "batt_wifi": ("audio", "rssi", "batt", "wifi"), "all": ("audio", "rssi", "noise", "ripple", "batt", "wifi"),
    "ripple_only": ("ripple",),
}


# ============================================================================= 6. 港區路網
M_RAIN, S_RAIN = 1.30, 1.50
SEGS = {  # id: (from, to, m_dry, s_dry, rho_B, fixed z)
    "e1a": ("G", "Y", 3.0, 0.12, 0.85, 0.412), "e1b": ("G", "Y'", 2.5, 0.10, 0.85, 0.25),
    "e2a": ("Y", "S", 4.0, 0.12, 0.85, 0.887), "e2b": ("Y'", "S", 4.0, 0.10, 0.85, 0.25),
    "e3": ("S", "X", 3.0, 0.10, 0.85, 0.169), "e4": ("X", "F", 1.5, 0.08, 0.85, 0.211),
    "e3d": ("S", "T", 4.5, 0.12, 0.85, 0.25), "eXT": ("X", "T", 1.5, 0.10, 0.85, 0.25),
    "e5a": ("F", "H", 1.6, 0.15, 1.30, 0.249), "e5b": ("F", "H", 1.5, 0.10, 0.85, 0.25),
    "e5c": ("T", "H", 2.0, 0.15, 1.30, 0.25), "e5d": ("T", "H", 1.2, 0.10, 0.85, 0.25),
    "e6a": ("H", "O", 1.5, 0.12, 0.85, 0.141), "e6b": ("H", "O", 2.0, 0.12, 0.85, 0.25),
    "e7a": ("O", "L", 1.4, 0.15, 0.85, 0.25), "e7b": ("O", "L", 1.7, 0.12, 0.85, 0.222),
}
SEG_ZH = {"e1a": "碼頭便道", "e1b": "海關路", "e2a": "貨櫃場出口", "e2b": "海關舊倉", "e3": "往開合橋", "e4": "過橋到魚市",
          "e3d": "鹽倉街往內陸", "eXT": "沿水道", "e5a": "魚市卸貨巷", "e5b": "魚市街", "e5c": "電車機廠", "e5d": "廣場平交道",
          "e6a": "港邊路", "e6b": "鐘樓街", "e7a": "運河堤", "e7b": "上坡巷"}
HARBOR_NODES = {"G": "九號碼頭閘門", "Y": "貨櫃場", "Y'": "海關舊倉", "S": "鹽倉街口", "X": "鹽倉開合橋", "T": "電車廣場",
                "F": "魚市", "H": "舊城下", "O": "舊城口", "L": "纜車下站"}


def seg_params(seg: str, rain: bool = True) -> Tuple[float, float]:
    _, _, m, s, _, _ = SEGS[seg]
    return (math.log(m * M_RAIN), s * S_RAIN) if rain else (math.log(m), s)


def seg_fixed(seg: str) -> float:
    mu, s = seg_params(seg, True)
    return round(math.exp(mu + SEGS[seg][5] * s), 2)


def seg_table() -> List[Dict[str, object]]:
    out = []
    for k, (a, b, m, s, rho, z) in SEGS.items():
        mud, sd = seg_params(k, False)
        mur, sr = seg_params(k, True)
        T = seg_fixed(k)
        out.append({"seg": k, "zh": SEG_ZH[k], "from": a, "to": b, "m_dry": m, "s_dry": s, "rho_B": rho, "z": z,
                    "dry_med": math.exp(mud), "dry_lo": math.exp(mud - Z95 * sd), "dry_hi": math.exp(mud + Z95 * sd),
                    "rain_med": math.exp(mur), "rain_sd": sr, "rain_lo": math.exp(mur - Z95 * sr), "rain_hi": math.exp(mur + Z95 * sr),
                    "fixed": T, "z_dry": (math.log(T) - mud) / sd, "z_rain": (math.log(T) - mur) / sr})
    return out


def r5_values() -> Dict[str, float]:
    m_dry, s_dry, M, S, t_limit = 3.0, 0.10, M_RAIN, S_RAIN, 4.2
    p_dry = plnorm(t_limit, math.log(m_dry), s_dry, lower=False)
    p_rain = plnorm(t_limit, math.log(m_dry * M), s_dry * S, lower=False)
    return {"p_dry": p_dry, "p_rain": p_rain, "p_rain_lower": plnorm(t_limit, math.log(m_dry * M), s_dry * S),
            "z_e1a_dry": (math.log(4.2) - math.log(3.0)) / 0.12, "z_e1a_rain": (math.log(4.2) - math.log(3.9)) / 0.18,
            "z_e2a_dry": (math.log(6.1) - math.log(4.0)) / 0.12, "z_e2a_rain": (math.log(6.1) - math.log(5.2)) / 0.18,
            "p_two_above": 0.05 * 0.05, "dens_rain_42": dlnorm(4.2, math.log(3.9), 0.15), "dens_dry_42": dlnorm(4.2, math.log(3.0), 0.10)}


# ---- 開合橋：固定格點 Simpson（Python 與 R 使用相同節點，誤差 < 1e-12）
D_MU, D_SD, D_MIN = 6.0, 2.0, 1.0
SIMPSON_N = 4000


def _simpson(f: Callable[[float], float], a: float, b: float, n: int = SIMPSON_N) -> float:
    h = (b - a) / n
    s = f(a) + f(b)
    for i in range(1, n):
        s += (4.0 if i % 2 else 2.0) * f(a + i * h)
    return s * h / 3.0


def _surv_D(x: float) -> float:
    """P(D' > x)，D' = max(D, 1)。"""
    return 1.0 if x < D_MIN else pnorm(x, D_MU, D_SD, lower=False)


def _excess_D(x: float) -> float:
    """E[(D' − x)⁺]。"""
    if x < D_MIN:
        a = (D_MIN - D_MU) / D_SD
        ed = D_MIN * pnorm(a) + D_MU * (1 - pnorm(a)) + D_SD * dnorm(a)
        return ed - x
    b = (x - D_MU) / D_SD
    return (D_MU - x) * pnorm(b, lower=False) + D_SD * dnorm(b)


def bridge_calc(dep: float, rain: bool = True) -> Dict[str, float]:
    """自 dep（22:00 起算分鐘）從鹽倉街口出發過 e3：到柵欄時橋是開的機率、平均等待、柵欄擦到。"""
    mu, s = seg_params("e3", rain)
    t0, t1 = 30.0 - dep, 30.0 + D_MIN - dep
    u_hi = mu + 12 * s

    # 兩段各自固定分支（x < D_MIN 與 x ≥ D_MIN），避免斷點落在節點上時受 1 ulp 影響
    a0 = (D_MIN - D_MU) / D_SD
    ed = D_MIN * pnorm(a0) + D_MU * (1 - pnorm(a0)) + D_SD * dnorm(a0)

    def o_lo(u: float) -> float:
        return dnorm(u, mu, s)

    def o_hi(u: float) -> float:
        return dnorm(u, mu, s) * pnorm(dep + math.exp(u) - 30.0, D_MU, D_SD, lower=False)

    def w_lo(u: float) -> float:
        return dnorm(u, mu, s) * (ed - (dep + math.exp(u) - 30.0))

    def w_hi(u: float) -> float:
        b = (dep + math.exp(u) - 30.0 - D_MU) / D_SD
        return dnorm(u, mu, s) * (-D_SD * b * pnorm(b, lower=False) + D_SD * dnorm(b))
    lo = math.log(t0)
    mid = math.log(t1)
    p_open = _simpson(o_lo, lo, mid) + _simpson(o_hi, mid, u_hi)
    ew = _simpson(w_lo, lo, mid) + _simpson(w_hi, mid, u_hi)
    p_after = plnorm(t0, mu, s, lower=False)
    scrape = plnorm(t0, mu, s) - plnorm(29.75 - dep, mu, s)
    return {"dep": dep, "p_after30": p_after, "p_open": p_open, "e_wait": ew / p_open if p_open > 0 else 0.0, "p_scrape": scrape}


def race(o_med: float, o_sd: float, a_med: float, a_sd: float) -> float:
    return pnorm((math.log(o_med) - math.log(a_med)) / math.sqrt(o_sd ** 2 + a_sd ** 2))


def race_tables() -> Dict[str, float]:
    sr = lambda seg: seg_params(seg, True)[1]  # noqa: E731
    o5 = 0.6 * 2.0 * M_RAIN
    o6 = 0.5 * 1.7 * M_RAIN
    o3 = 4.5 * M_RAIN
    north = race(o3, sr("e3d"), 6.0 * M_RAIN, 0.25)
    return {"d5_bell": race(o5, sr("e6b"), 1.4 * M_RAIN, 0.35), "d5_bell_cam": race(o5, sr("e6b"), 1.4 * M_RAIN, 0.12),
            "d6_uphill": race(o6, sr("e7b"), 1.7 * M_RAIN, 0.35), "d6_uphill_cam": race(o6, sr("e7b"), 1.7 * M_RAIN, 0.12),
            "d3_detour_north": north, "d3_detour_north_cam": race(o3, sr("e3d"), 6.0 * M_RAIN, 0.12),
            "d3_detour_mixed": 0.4 * 0.85 + 0.6 * north}


def rain_residuals() -> Dict[str, object]:
    path = ["e1a", "e2a", "e3", "e4", "e5a", "e6a", "e7b"]
    r = [SEGS[k][5] * seg_params(k, True)[1] for k in path]
    sd = [seg_params(k, True)[1] for k in path]
    out: Dict[str, object] = {"path": path, "resid": r, "sd": sd}
    for n in (4, 5, 6, 7):
        w = [1 / x ** 2 for x in sd[:n]]
        rb = sum(a * b for a, b in zip(r[:n], w)) / sum(w)
        out[f"rbar{n}"] = rb
        out[f"se{n}"] = 1 / math.sqrt(sum(w))
        out[f"p_sign{n}"] = 0.5 ** n
    return out


# ---- 港區追逐模擬（固定種子與 LIVE 共用同一套規則）
TRAM_TIMES = sorted([3, 13, 23, 33, 43] + [7, 17, 27, 37, 47] + [5, 20, 35, 50])


def tram_wait(t: float) -> float:
    """t 為 22:00 起算分鐘；平交道每班封閉 45 秒。"""
    for c in TRAM_TIMES:
        if c <= t < c + 0.75:
            return c + 0.75 - t
    return 0.0


FIXED_DRAWS = {"D": 6.4, "u_hide": 0.62, "u_guess": 0.40, "A_state": "NORTH", "u_plaza": 0.5, "z_A_plaza": -0.5,
               "z_A_d5": 0.0, "z_A_d6": -1.304, "z_A_plat": -1.242, "z_B_lost": math.log(7.6 / 7.0) / 0.2,
               "u_mirror": 0.71, "u_skid": 0.18, "u_seen": 0.30}

DEFAULT_POLICY = {"d1": "quay", "d2": "hide", "d3": "cross", "d4": "staff", "d5": "harbor", "d6": "uphill",
                  "pre_waits": 0, "rain_ready": True}


class FixedProvider:
    def seg(self, k: str) -> float:
        return seg_fixed(k)

    def draw(self, k: str):  # noqa: ANN201
        return FIXED_DRAWS[k]


class LiveProvider:
    """LIVE：各段 z ~ N(0, 1)；fixed 集合內的鍵沿用固定值（條件蒙地卡羅）。"""

    def __init__(self, rng: np.random.Generator, fixed_keys: Sequence[str] = ()):
        self.rng = rng
        self.fixed = set(fixed_keys)

    def seg(self, k: str) -> float:
        if k in self.fixed:
            return seg_fixed(k)
        mu, s = seg_params(k, True)
        return math.exp(mu + s * float(self.rng.standard_normal()))

    def draw(self, k: str):  # noqa: ANN201
        if k in self.fixed:
            return FIXED_DRAWS[k]
        r = self.rng
        if k == "D":
            return max(D_MIN, D_MU + D_SD * float(r.standard_normal()))
        if k == "A_state":
            return "AT_T" if float(r.random()) < 0.4 else "NORTH"
        if k.startswith("z_"):
            return float(r.standard_normal())
        return float(r.random())


def harbor_run(g0: float, policy: Optional[Dict[str, object]] = None, prov=None, truncate: bool = False) -> Dict[str, object]:  # noqa: ANN001
    """第二部追逐（D1–D6）。時間為 22:00 起算分鐘。"""
    pol = dict(DEFAULT_POLICY)
    if policy:
        pol.update(policy)
    prov = prov or FixedProvider()
    t = 13.0
    g = g0                # 乙車落後（分）
    gA: Optional[float] = None  # 甲車尾隨距離（None＝攔截角色）
    B_lost = False
    dmg = 0
    ev: List[Tuple[str, float]] = [("start", t)]
    A_state = None

    def hit() -> None:
        nonlocal dmg
        dmg = min(3, dmg + 1)

    def leg(seg: str, extra_wait: float = 0.0) -> float:
        nonlocal t, g, gA
        T = prov.seg(seg)
        rho = SEGS[seg][4]
        t += T + extra_wait
        if not B_lost:
            g += (rho - 1.0) * T
        if gA is not None:
            gA += (rho - 1.0) * T
        return T

    def collide_check(node: str) -> None:
        nonlocal t, g, gA
        bump = False
        if not B_lost and g < 0.25:
            hit(); g = 1.5; bump = True
        if gA is not None and gA < 0.25:
            hit(); gA = 1.5; bump = True
        if bump:
            t += 0.5
            ev.append((f"collide@{node}", t))

    # D1 九號碼頭閘門
    if pol["d1"] == "quay":
        leg("e1a"); collide_check("Y"); ev.append(("Y", t))
    else:
        leg("e1b")
        if float(prov.draw("u_seen")) < 0.85:
            gA = 0.4
            ev.append(("A_tail", t))
        collide_check("Y'"); ev.append(("Y'", t))
    # D2 貨櫃場
    if pol["d2"] == "hide":
        p_ok = 0.5 if gA is not None else (0.8 if g > 1.0 else 0.55)
        if float(prov.draw("u_hide")) < p_ok:
            t += 2.5; g = max(g, 3.5); gA = None
            ev.append(("hide_ok", t))
        else:
            t += 1.0; hit(); g = 1.5
            ev.append(("hide_fail", t))
    leg("e2a" if pol["d1"] == "quay" else "e2b")
    collide_check("S"); ev.append(("S", t))
    # 鹽倉街口：攝影機查詢／跑一千次（每次 15 秒）
    w = 0.25 * int(pol["pre_waits"])  # type: ignore[arg-type]
    t += w
    if not B_lost:
        g -= w
    t_d3 = t
    A_state = prov.draw("A_state") if gA is None else "TAIL"
    A_plaza = t_d3 + math.exp(math.log(6.0 * M_RAIN) + 0.25 * float(prov.draw("z_A_plaza"))) if A_state == "NORTH" else None
    if not B_lost and g > 1.5 and float(prov.draw("u_guess")) >= 0.7:
        g += 2.0
    side = "F"
    t_gate = None
    bridge = "none"
    if pol["d3"] == "cross":
        leg("e3")
        t_gate = t
        D = float(prov.draw("D"))
        if 29.75 <= t < 30.0:
            hit(); bridge = "scrape"
        elif 30.0 <= t < 30.0 + D:
            bridge = "open"
        if bridge == "open":
            if not pol["rain_ready"]:
                t += 0.5
            if not B_lost:
                bx = t_gate + g
                g = (30.0 + D - t_gate) if 30.0 <= bx < 30.0 + D else g
            leg("eXT")
            side = "T"
        else:
            if not B_lost:
                bx = t_gate + g
                if 30.0 <= bx < 30.0 + D:
                    g = 30.0 + D - t_gate
            if not B_lost and g >= 5.0:
                B_lost = True
            leg("e4")
            side = "F"
        ev.append(("gate", t_gate))
    else:
        leg("e3d")
        side = "T"
    if not B_lost and g >= 5.0:
        B_lost = True
    # 經過電車廣場：甲車攔截
    if side == "T" and gA is None:
        if A_state == "AT_T":
            if float(prov.draw("u_plaza")) < 0.85:
                hit(); t += 1.5; gA = 0.5; ev.append(("intercept@T", t))
        elif A_plaza is not None and A_plaza <= t:
            hit(); t += 1.5; gA = 0.5; ev.append(("intercept@T", t))
    collide_check(side); ev.append((side, t))
    # D4
    staff = pol["d4"] == "staff"
    if side == "F":
        if staff:
            leg("e5a")
            if float(prov.draw("u_mirror")) < 0.3:
                hit(); ev.append(("mirror", t))
        else:
            wait_o = 1.0
            if not B_lost:
                g += max(0.0, 1.0 - g) - 1.0
            leg("e5b", wait_o)
    else:
        if staff:
            leg("e5c")
        else:
            wo = tram_wait(t)
            if not B_lost:
                wb = tram_wait(t + g)
                g += wb - wo
            t += wo
            leg("e5d")
    if not B_lost and g >= 5.0:
        B_lost = True
    collide_check("H"); ev.append(("H", t))
    # D5
    if pol["d5"] == "harbor":
        leg("e6a")
    else:
        T = prov.seg("e6b")
        a5 = 1.4 * M_RAIN * math.exp(0.35 * float(prov.draw("z_A_d5")))
        t_h = t
        t += T
        if not B_lost:
            g += (SEGS["e6b"][4] - 1) * T
        if gA is not None:
            gA += (SEGS["e6b"][4] - 1) * T
        elif a5 <= 0.6 * T:
            hit(); t += 1.5; gA = 0.5; ev.append(("intercept@bell", t_h + 0.6 * T))
    collide_check("O"); ev.append(("O", t))
    # D6
    ramp = 0.0
    if pol["d6"] == "canal":
        leg("e7a")
        if float(prov.draw("u_skid")) < 0.25:
            t += 0.5; hit(); ev.append(("skid", t))
        walk, ramp = 0.4, 0.8
    else:
        T = prov.seg("e7b")
        a6 = 1.7 * M_RAIN * math.exp(0.35 * float(prov.draw("z_A_d6")))
        t_o = t
        t += T
        if not B_lost:
            g += (SEGS["e7b"][4] - 1) * T
        if gA is not None:
            gA += (SEGS["e7b"][4] - 1) * T
        elif a6 <= 0.5 * T:
            hit(); t += 1.5; gA = 0.5; ev.append(("intercept@uphill", t_o + 0.5 * T))
        walk = 0.5
    collide_check("L")
    t_L = t
    board = t_L + walk
    if gA is None:
        A_plat = 35.5 + math.exp(math.log(5.0 * M_RAIN) + 0.12 * float(prov.draw("z_A_plat"))) + ramp
    else:
        A_plat = t_L + max(gA, 0.3) + 0.4 + ramp
    if B_lost:
        B_plat = 35.0 + math.exp(math.log(7.0) + 0.2 * float(prov.draw("z_B_lost"))) + ramp
    else:
        B_plat = t_L + max(g, 0.3) + 0.4 + ramp
    first = min(A_plat, B_plat)
    trunc = truncate and board > 41.75
    if trunc:
        board = 41.75
    clean = board <= 41.0 and first >= 41.0
    ev.append(("board", board))
    return {"board": board, "t_L": t_L, "A_plat": A_plat, "B_plat": B_plat, "first": first, "damage": dmg, "clean": clean,
            "on_time": board <= 41.0, "B_lost": B_lost, "bridge": bridge, "t_gate": t_gate, "side": side, "events": ev,
            "g_final": g, "truncated": trunc, "t_d3": t_d3}


def g0_value(margin: int, k_spot: int, d_delay: int) -> float:
    return min(2.5, max(0.5, 1.5 + 0.5 * margin - 0.5 * k_spot - 0.25 * d_delay))


def harbor_branches() -> Dict[str, Dict[str, object]]:
    def pack(r: Dict[str, object]) -> Dict[str, object]:
        return {k: r[k] for k in ("board", "A_plat", "B_plat", "first", "damage", "clean", "B_lost", "bridge", "t_gate", "side", "t_L")}
    out = {"reference": pack(harbor_run(2.5))}
    for name, pol in (("d6_canal", {"d6": "canal"}), ("d1_customs", {"d1": "customs"}), ("d2_go", {"d2": "go"}),
                      ("d3_detour", {"d3": "detour"}), ("d4_street", {"d4": "public"}), ("d5_bell", {"d5": "bell"}),
                      ("pre1", {"pre_waits": 1}), ("pre2", {"pre_waits": 2}), ("pre1_unready", {"pre_waits": 1, "rain_ready": False}),
                      ("alt_line", {"pre_waits": 1, "d6": "canal"})):
        out[name] = pack(harbor_run(2.5, pol))
    out["g0_1.5"] = pack(harbor_run(1.5))
    out["g0_1.75"] = pack(harbor_run(1.75))
    out["g0_2.25"] = pack(harbor_run(2.25))
    return out


def harbor_mc(n: int, policy: Optional[Dict[str, object]] = None, g0: float = 2.5, seed: int = SEED,
              fixed_keys: Sequence[str] = ()) -> Dict[str, object]:
    rng = np.random.default_rng(seed)
    prov = LiveProvider(rng, fixed_keys)
    boards: List[float] = []
    dmg = [0, 0, 0, 0]
    on = cl = lost = opened = 0
    for _ in range(n):
        r = harbor_run(g0, policy, prov, truncate=True)
        boards.append(float(r["board"]))  # type: ignore[arg-type]
        dmg[int(r["damage"])] += 1  # type: ignore[arg-type]
        on += bool(r["on_time"])
        cl += bool(r["clean"])
        lost += bool(r["B_lost"])
        opened += r["bridge"] == "open"
    return {"n": n, "on_time": on / n, "clean": cl / n, "mean_damage": sum(i * c for i, c in enumerate(dmg)) / n,
            "damage_dist": [c / n for c in dmg], "B_lost": lost / n, "bridge_open": opened / n,
            "board_q50": float(np.median(boards)), "le_4130": sum(1 for b in boards if b <= 41.5) / n,
            "gt_4145": sum(1 for b in boards if b >= 41.75) / n}


DECISION_FIXED = {  # 各決策點之前已實現（參考路線）的鍵
    "D1": (),
    "D2": ("e1a", "u_seen"),
    "D3": ("e1a", "u_seen", "u_hide", "e2a", "e1b", "e2b"),
    "D4": ("e1a", "u_seen", "u_hide", "e2a", "e1b", "e2b", "e3", "e4", "D", "u_guess", "A_state", "z_A_plaza", "e3d", "eXT"),
    "D5": ("e1a", "u_seen", "u_hide", "e2a", "e1b", "e2b", "e3", "e4", "D", "u_guess", "A_state", "z_A_plaza", "e3d", "eXT", "e5a", "u_mirror", "e5b", "e5c", "e5d"),
    "D6": ("e1a", "u_seen", "u_hide", "e2a", "e1b", "e2b", "e3", "e4", "D", "u_guess", "A_state", "z_A_plaza", "e3d", "eXT", "e5a", "u_mirror", "e5b", "e5c", "e5d", "e6a", "e6b", "z_A_d5"),
}
DECISION_OPTIONS = {"D1": ("d1", ("quay", "customs")), "D2": ("d2", ("hide", "go")), "D3": ("d3", ("cross", "detour")),
                    "D4": ("d4", ("staff", "public")), "D5": ("d5", ("harbor", "bell")), "D6": ("d6", ("canal", "uphill"))}


def conditional_mc(n_dots: int = 1000, n_summary: int = 20000) -> Dict[str, object]:
    out: Dict[str, object] = {}
    for di, (dp, (key, opts)) in enumerate(DECISION_OPTIONS.items()):
        out[dp] = {}
        for oi, o in enumerate(opts):
            seed = SEED + 10 * (di + 1) + oi
            rng = np.random.default_rng(seed)
            prov = LiveProvider(rng, DECISION_FIXED[dp])
            dots = []
            for _ in range(n_dots):
                r = harbor_run(2.5, {key: o}, prov, truncate=True)
                dots.append([int(round((float(r["board"]) - 30.0) * 60)), int(r["damage"]), 1 if r["clean"] else 0])  # type: ignore[arg-type]
            summ = harbor_mc(n_summary, {key: o}, seed=seed + 5000, fixed_keys=DECISION_FIXED[dp])
            out[dp][o] = {"seed": seed, "dots": dots, "on_time": summ["on_time"], "clean": summ["clean"],
                          "mean_damage": summ["mean_damage"], "damage_dist": summ["damage_dist"]}
    return out


# ============================================================================= 7. SP4A 說明會狀態機（Phase H）
CHIPS = {  # 主張／數字：ok / half / wrong；保留語：份量；配對（ok 主張只與指定數字為「對」，交叉＝半對）
    "B1": {"A": ("ok", "half", "wrong"), "N": ("ok", "half", "wrong"), "H": (1, 0, 2), "target": (1,), "pair": None},
    "B4": {"A": ("ok", "ok", "wrong"), "N": ("ok", "ok", "wrong"), "H": (0, 1, 2), "target": (0,), "pair": {1: 2, 2: 1}},
    "B6": {"A": ("ok", "wrong", "half"), "N": ("ok", "ok", "wrong"), "H": (0, 1, 2), "target": (0,), "pair": None},
    "B7": {"A": ("ok", "wrong", "ok"), "N": ("ok", "ok", "half"), "H": (1, 0, 2), "target": (1,), "pair": None},
    "B10": {"A": ("ok", "wrong", "wrong"), "N": ("ok", "ok", "wrong"), "H": (1, 2, 0), "target": (1, 2), "pair": None},
    "B5W": {"A": ("ok", "wrong", "ok"), "N": ("ok", "ok", "wrong"), "H": (1, 0, 1), "target": (0, 1, 2), "pair": None},
}


def grade_chips(win: str, a: int, n: int, h: int) -> str:
    """a, n, h ∈ {1, 2, 3}。回傳 precise / soft / hard / half / wrong / wrong2（多兩級）。"""
    c = CHIPS[win]
    ca, cn = c["A"][a - 1], c["N"][n - 1]  # type: ignore[index]
    if "wrong" in (ca, cn):
        return "wrong"
    pair = c["pair"]
    if "half" in (ca, cn) or (pair and pair.get(a) != n):  # type: ignore[union-attr]
        return "half"
    wgt = c["H"][h - 1]  # type: ignore[index]
    tg = c["target"]  # type: ignore[assignment]
    if wgt in tg:
        return "precise"
    d = wgt - max(tg) if wgt > max(tg) else wgt - min(tg)
    return "soft" if d == 1 else ("hard" if d == -1 else "wrong2")


@dataclass
class SP4AState:
    S: int = 25
    D: int = 30
    E: int = 0
    soft: int = 0
    aalto: bool = False
    refused: bool = False
    precise: int = 0
    wrong: int = 0
    windows: int = 0
    offset: int = 0
    open_t: Optional[int] = None
    block_end: Optional[int] = None
    vdb_done: Optional[int] = None
    H: Optional[int] = None
    cap_sec: Optional[int] = None
    rows: Optional[int] = None
    capture: Optional[str] = None
    snap: Tuple[int, int, int] = (0, 0, 0)
    log: List[str] = field(default_factory=list)

    def add(self, dS: int = 0, dD: int = 0, dE: int = 0) -> None:
        self.S = min(95, max(0, self.S + dS))
        self.D = min(95, max(0, self.D + dD))
        self.E = min(5, max(0, self.E + dE))


def _sec(hh: int, mm: int, ss: int = 0) -> int:
    return (hh - 21) * 3600 + mm * 60 + ss


BEAT_END = {"B1": _sec(21, 14), "B2": _sec(21, 16), "B4": _sec(21, 25), "B5": _sec(21, 31), "B6": _sec(21, 38), "B7": _sec(21, 43)}
T_ARRIVAL, T_GANG = _sec(21, 47), _sec(21, 58)


def _soft_hit(st: SP4AState) -> None:
    st.soft += 1
    if st.soft == 2 and not st.aalto:
        st.aalto = True
        st.add(5, 0, -1)
        st.log.append("aalto_line")


def _apply_grade(st: SP4AState, win: str, g: str, remedy: Optional[bool] = None) -> None:
    st.windows += 1
    if g == "precise":
        st.precise += 1
        st.add(-3, 0, 1)
    elif g == "soft":
        st.add(0, 0, -1)
        _soft_hit(st)
    elif g == "hard":
        st.add(5)
    elif g == "half":
        st.add(2)
    elif g in ("wrong", "wrong2"):
        st.wrong += 1
        st.add(10, 8)
        if g == "wrong2":
            _soft_hit(st)
        if remedy:
            st.add(-5)
    elif g == "timeout":
        st.add(6, 3)
    st.log.append(f"{win}:{g}")


def _open_table(st: SP4AState, ask_t: int, dask_reply: Optional[str]) -> None:
    st.open_t = ask_t + 60
    st.block_end = ask_t + 240
    st.snap = (st.S, st.D, st.E)
    H = min(240, max(30, 240 - 3 * st.S))
    if st.D >= 60:
        if dask_reply == "curve":
            H -= 10
            st.add(0, 5)
        elif dask_reply == "agree":
            H = min(H, 40)
        else:
            st.add(0, 10)
    st.H = H
    st.cap_sec = max(0, min(H, T_GANG - st.open_t))
    prog = min(1.0, st.cap_sec / 90)
    st.rows = int(math.floor(prog * 600 + 1e-9))
    st.capture = "FULL" if prog >= 1.0 else "PARTIAL"


def sp4a_run(plan: Optional[Dict[str, object]] = None) -> Dict[str, object]:
    """plan 鍵（預設為 Phase H 參考局）：
    B1/B4/B6/B7/B10: (a, n, h) 或 'timeout'；remedy_<win>: bool
    B2: counter|grace|explain|timeout；roc: press|timeout
    B5: you|word|(a,n,h)|timeout
    stall: [win,...]；skip_case: bool；mangle_b7: better|ok|fail；mangle_b10 隨 H1
    ask: 'B1'|'B2'|'B4'|'B5'|'B6'|'B7'|'qa_start'|'wait'
    qa: 'interrupt'|'vdb_first'|'let_finish'（ask='wait' 時）；late_ask: 秒（V12）
    b9: A|B|C；b9_go: bool（C 的微即時改選 A）；dask_reply: curve|agree|timeout；exit_dir: left|bookwall|timeout
    force_D: int（D05 測試）
    line: 秒（「最晚離開」那條線，21:00 起算）；told: bool（場二有沒有告訴奧斯卡）。沒有 line 時照舊的算法（離席＝自然講完）
    """
    p: Dict[str, object] = {"B1": (1, 1, 1), "B2": "grace", "roc": "press", "B4": (2, 1, 1), "B5": "you", "B6": (1, 1, 1),
                            "B7": (1, 1, 1), "mangle_b7": "better", "ask": "B7", "b9": "A", "B10": (1, 1, 1), "exit_dir": "left"}
    if plan:
        p.update(plan)
    st = SP4AState()
    stalls = set(p.get("stall", ()))  # type: ignore[arg-type]

    def chip_window(win: str) -> None:
        v = p[win]
        if win in stalls:
            st.add(5)
            st.offset += 60
        if v == "timeout":
            _apply_grade(st, win, "timeout")
            return
        a, n, h = v  # type: ignore[misc]
        g = grade_chips(win, a, n, h)
        _apply_grade(st, win, g, bool(p.get(f"remedy_{win}")) if (win in ("B1", "B4") and g == "wrong" and (win == "B4" or n == 3)) else None)
        if win == "B4" and g == "precise" and a == 2 and h == 1:
            st.add(0, -10)
        if win == "B7":
            if g == "wrong":
                st.add(0, -5)
            if n == 1:
                m = p.get("mangle_b7", "better")
                if m == "better":
                    st.add(-3)
                elif m == "fail":
                    st.add(10, 8)
        if win == "B10" and h == 1 and g == "precise":
            st.add(-3)

    early = set(p.get("early_asks", ()))  # type: ignore[arg-type]

    def maybe_ask(win: str) -> None:
        if win in early and st.open_t is None:
            if win in ("B1", "B2", "B4") or (win == "B5" and st.E < 4) or (win == "B6" and st.E < 3):
                st.add(25); st.refused = True
                st.log.append(f"refused@{win}")
                return
        if p.get("ask") != win or st.open_t is not None:
            return
        end = BEAT_END[win] + st.offset
        if win in ("B1", "B2", "B4"):
            st.add(25); st.refused = True; return
        if win == "B5":
            if st.E >= 4:
                st.add(10); _open_table(st, end, p.get("dask_reply")); st.offset += 240  # type: ignore[arg-type]
            else:
                st.add(25); st.refused = True
            return
        if win == "B6":
            if st.E >= 3:
                st.add(10); _open_table(st, end, p.get("dask_reply")); st.offset += 240  # type: ignore[arg-type]
            else:
                st.add(25); st.refused = True
            return
        if win == "B7":
            if st.E >= 3:
                st.add(0, 5); _open_table(st, end, p.get("dask_reply")); st.offset += 240  # type: ignore[arg-type]
            else:
                st.log.append("b7_declined")
                p["ask"] = "wait"
                p.setdefault("qa", "interrupt")

    # B0 暖身不計分
    chip_window("B1"); maybe_ask("B1")
    if "B2" in stalls:
        st.add(5); st.offset += 60
    b2 = p["B2"]
    st.windows += 1
    if b2 in ("counter", "grace"):
        st.precise += 1
        st.add(-3, 15 if b2 == "counter" else 5, 1)
        if p.get("roc") == "timeout":
            st.add(2)
    elif b2 == "explain":
        st.add(0, 5, -1); _soft_hit(st)
    else:
        st.add(2, -5)
    st.log.append(f"B2:{b2}")
    maybe_ask("B2")
    chip_window("B4"); maybe_ask("B4")
    b5 = p["B5"]
    st.windows += 1
    if b5 in ("you", "word"):
        st.precise += 1
        st.add(-3, 0, 2)
    elif b5 == "timeout":
        st.add(2)
    else:
        a, n, h = b5  # type: ignore[misc]
        g = grade_chips("B5W", a, n, h)
        if g == "wrong":
            st.wrong += 1
            st.add(10, 8)
            if p.get("remedy_B5"):
                st.add(-5)
        else:
            st.add(5)
    st.log.append(f"B5:{b5}")
    maybe_ask("B5")
    if p.get("skip_case"):
        st.add(5)
        if st.E >= 2:
            st.offset -= 240
    chip_window("B6")
    if p.get("ask_seven"):
        st.add(5)
        st.offset += 60
    maybe_ask("B6")
    chip_window("B7"); maybe_ask("B7")
    qa = BEAT_END["B7"] + st.offset
    vdb_start: Optional[int] = None
    b9 = p.get("b9", "A")
    if p.get("b9_go") and b9 == "C":
        b9 = "A"
    b10_counted = True

    def qa_cost(interrupt: bool) -> int:
        c = (10 if st.E < 3 else 0) + (10 if st.refused else 0)
        if interrupt and st.E >= 3:
            c += 5
        return c

    if st.open_t is None:
        if p.get("ask") == "qa_start":
            st.add(qa_cost(False), 5)
            _open_table(st, qa, p.get("dask_reply"))  # type: ignore[arg-type]
        else:  # 等問答：達斯克 3 分、佩爾 3 分
            st.add(0, -10)
            pell_end = qa + 360
            mode = p.get("qa", "let_finish")
            if mode == "interrupt" and qa + 180 <= T_ARRIVAL < pell_end:
                st.add(qa_cost(True), 5)
                _open_table(st, T_ARRIVAL, p.get("dask_reply"))  # type: ignore[arg-type]
            elif mode == "interrupt":
                st.add(qa_cost(True), 5)
                _open_table(st, max(T_ARRIVAL, qa + 180), p.get("dask_reply"))  # type: ignore[arg-type]
            elif mode == "vdb_first":
                vdb_start = pell_end
                st.add(15)
                ask_t = int(p.get("late_ask", vdb_start + 180))  # type: ignore[arg-type]
                st.add(qa_cost(False))
                _open_table(st, ask_t, p.get("dask_reply"))  # type: ignore[arg-type]
            else:
                ask_t = int(p.get("late_ask", pell_end))  # type: ignore[arg-type]
                st.add(qa_cost(False))
                _open_table(st, ask_t, p.get("dask_reply"))  # type: ignore[arg-type]
            b9 = "A"
    tb = int(st.block_end)  # type: ignore[arg-type]
    wrap: Optional[int]
    ask_b10 = True
    if vdb_start is not None:
        wrap = max(tb, vdb_start + 180)
    elif tb < T_ARRIVAL:
        wrap = tb + 180
    else:
        if b9 == "A":
            wrap = max(tb, T_ARRIVAL) + 180
        elif b9 == "B":
            st.add(0, -10)
            wrap = max(tb, T_ARRIVAL) + 180 + 180
        else:
            wrap = max(tb, T_ARRIVAL)
            ask_b10 = False
    # 第二輪場四「最晚離開照線走」（製作人選甲）：告訴過奧斯卡，線一到就走；沒告訴，晚 2 分鐘才走得了。
    # 擷取進行中不打斷（不早於擷取結束），也不晚於自然講完。夫人的問題（自然講完前 3 分鐘開始）還沒問就到線：跳過提詞，照「直接收尾」計分。
    depart, depart_by = wrap, "done"
    if p.get("line") is not None:
        line = int(p["line"]) + (0 if p.get("told") else 120)  # type: ignore[arg-type]
        if line < wrap:
            cap_end = int(st.open_t) + int(st.cap_sec)  # type: ignore[arg-type]
            depart = min(wrap, max(line, cap_end))
            depart_by = "line" if depart < wrap else "done"
            if ask_b10 and depart <= wrap - 180:
                ask_b10 = False
    if ask_b10:
        _b10(st, p)
    else:
        b10_counted = False
    if p.get("force_D") is not None:
        st.D = int(p["force_D"])  # type: ignore[arg-type]
    if depart > T_GANG:
        margin = 0
    elif depart <= _sec(21, 50):
        margin = 2
    elif depart <= _sec(21, 55):
        margin = 1
    else:
        margin = 0
    if st.D >= 80 and p.get("exit_dir") != "bookwall":
        margin = max(0, margin - 1)
    n_win = 7 if b10_counted else 6
    prec = st.precise
    return {"S": st.S, "D": st.D, "E": st.E, "open": hhmmss(st.open_t) if st.open_t is not None else None, "open_sec": st.open_t,
            "H": st.H, "capture": st.capture, "rows": st.rows, "wrap": hhmmss(wrap) if wrap is not None else None, "wrap_sec": wrap,
            "margin": margin, "precise": prec, "windows": n_win, "wrong": st.wrong, "log": st.log, "cap_sec": st.cap_sec,
            "S_open": st.snap[0], "D_open": st.snap[1], "E_open": st.snap[2],
            "depart": hhmmss(depart), "depart_sec": depart, "depart_by": depart_by}


def _b10(st: SP4AState, p: Dict[str, object]) -> None:
    v = p.get("B10", (1, 1, 1))
    if v == "timeout":
        _apply_grade(st, "B10", "timeout")
        return
    a, n, h = v  # type: ignore[misc]
    g = grade_chips("B10", a, n, h)
    _apply_grade(st, "B10", g)
    if h == 1 and g == "precise":
        st.add(-3)


SP4A_CASES: Dict[str, Dict[str, object]] = {
    "V01": {},
    "V02": {"ask": "B5"},
    "V03": {"early_asks": ("B2",), "ask": "qa_start"},
    "V04": {"B1": (1, 2, 1), "B2": "explain", "roc": "timeout", "B4": (1, 1, 1), "early_asks": ("B4",), "ask": "qa_start", "B5": (1, 1, 1), "B6": (3, 1, 1), "B7": (1, 3, 1)},
    "V05": {"ask": "wait", "qa": "let_finish"},
    "V06": {"ask": "wait", "qa": "interrupt"},
    "V07": {"B2": "counter", "roc": "timeout", "B4": (3, 1, 1), "remedy_B4": True, "B6": (1, 1, 3), "dask_reply": "curve"},
    "V08": {"B2": "counter", "roc": "timeout", "B4": (3, 1, 1), "remedy_B4": True, "B6": (1, 1, 3), "dask_reply": "agree"},
    "V08b": {"B2": "counter", "roc": "timeout", "B4": (3, 1, 1), "remedy_B4": True, "B6": (1, 1, 3), "dask_reply": "timeout"},
    "V09": {"B1": "timeout", "B2": "timeout", "B4": "timeout", "B5": "timeout", "B6": "timeout", "B7": "timeout", "B10": "timeout", "ask": "qa_start"},
    "V10": {"skip_case": True},
    "V11": {"ask": "wait", "qa": "vdb_first"},
    "V12": {"ask": "wait", "qa": "vdb_first", "late_ask": _sec(21, 55, 45)},
    "V13": {"b9": "B"},
    "D01": {"B1": (1, 1, 1), "B4": (2, 1, 2), "B5": (1, 1, 1), "B6": (1, 1, 2), "B7": (1, 1, 1), "B10": (1, 1, 1)},
    "D02": {"B1": (1, 1, 1), "B4": (2, 1, 2), "B5": "you", "B6": (1, 1, 2), "B7": (1, 1, 1), "B10": (1, 1, 1)},
    "D03a": {"B1": (1, 1, 2), "B2": "counter", "B4": (2, 1, 1), "B5": "you", "B6": (1, 1, 1), "B7": (1, 1, 2), "B10": (1, 1, 3)},
    "D03b": {"B1": (1, 1, 2), "B2": "counter", "B4": (2, 1, 1), "B5": (1, 1, 1), "B6": (1, 1, 1), "B7": (1, 1, 2), "B10": (1, 1, 3)},
    "D04": {"B1": (3, 3, 3), "B2": "explain", "B4": (2, 1, 3), "B5": (3, 2, 1), "B6": (1, 1, 3), "B7": (1, 2, 3), "B10": (3, 3, 2)},
    "D05_bookwall": {"force_D": 85, "exit_dir": "bookwall"},
    "D05_left": {"force_D": 85, "exit_dir": "left"},
    "D05_timeout": {"force_D": 85, "exit_dir": "timeout"},
    # 第二輪場四「最晚離開」：同一組輸入加上那條線（21:00 起算秒）和有沒有告訴奧斯卡
    "L01": {"line": _sec(21, 45), "told": True},
    "L02": {"ask": "wait", "qa": "let_finish", "line": _sec(21, 50), "told": True},
    "L03": {"ask": "wait", "qa": "let_finish", "line": _sec(21, 50), "told": False},
    "L04": {"b9": "B", "line": _sec(21, 50), "told": True},
    "L05": {"b9": "B", "line": _sec(21, 50), "told": False},
    "L06": {"ask": "wait", "qa": "interrupt", "line": _sec(21, 55), "told": True},
    "L07": {"ask": "wait", "qa": "interrupt", "line": _sec(21, 50), "told": False},
    "L08": {"ask": "wait", "qa": "vdb_first", "line": _sec(21, 50), "told": True},
    "L09": {"ask": "wait", "qa": "vdb_first", "late_ask": _sec(21, 55, 45), "line": _sec(22, 5), "told": True},
    "L10": {"b9": "C", "line": _sec(21, 45), "told": True},
    "L11": {"ask": "B5", "line": _sec(21, 45), "told": True},
    "L12": {"ask": "wait", "qa": "let_finish", "line": _sec(21, 55), "told": False},
}


def run_case(name: str) -> Dict[str, object]:
    return sp4a_run(SP4A_CASES[name])


# ============================================================================= 8. SP4B 習慣計數與判斷
HABIT_ATTR = {
    "P1": {"staff": {"S": 1}, "public": {"S": 0}},
    "P2": {"down": {"D": 1}, "up": {"D": 0}},
    "P3": {"casino": {"W": 1, "S": 0}, "alley": {"W": 0, "S": 1}},
    "P4": {"supply": {"W": 1, "S": 1, "D": 1}, "gangway": {"W": 0, "S": 0, "D": 0}, "pilot": {"W": 1, "S": 1, "D": 0}},
    "D1": {"quay": {"W": 1, "S": 1}, "customs": {"W": 0, "S": 0}},
    "D3": {"cross": {"W": 1}, "detour": {"W": 0}},
    "D4": {"staff": {"S": 1}, "public": {"S": 0}},
    "D5": {"harbor": {"W": 1, "D": 1}, "bell": {"W": 0, "D": 0}},
    "D6": {"canal": {"W": 1, "D": 1}, "uphill": {"W": 0, "D": 0}},
}
HABIT_DEFAULT = {"P1": "staff", "P2": "down", "P3": "casino", "P4": "supply", "D1": "quay", "D3": "cross", "D4": "staff", "D5": "harbor", "D6": "uphill"}


def habit(choices: Optional[Dict[str, str]] = None) -> Dict[str, object]:
    c = dict(HABIT_DEFAULT)
    if choices:
        c.update(choices)
    log = []
    k = {"W": 0, "S": 0, "D": 0}
    for cp in ("P1", "P2", "P3", "P4", "D1", "D3", "D4", "D5", "D6"):
        a = HABIT_ATTR[cp][c[cp]]
        log.append({"cp": cp, **a})
        for key, v in a.items():
            k[key] += v
    return {"W": k["W"], "nW": 6, "S": k["S"], "nS": 5, "D": k["D"], "nD": 4, "log": log}


# ============================================================================= 9. 彙整與輸出
def build() -> Dict[str, object]:
    rows = kestrel_validation()
    ks = kestrel_summary(rows)
    tr = train_tables()
    sh = ship_tables()
    cases = {k: run_case(k) for k in SP4A_CASES}
    caps = {n: capture_scan(rows, n) for n in (600, 540, 500, 400, 340, 280, 279, 266, 200)}
    truth: Dict[str, object] = {
        "meta": {"version": "1.0", "seed": SEED, "source": "BUILD/stats_py/sp4_model.py", "M_rain": M_RAIN, "S_rain": S_RAIN,
                 "notes": "全程合成規則資料（F6）；P3／P4 精確濾波值與 V2 舊表差 < 0.025，以本模型為準。"},
        "kestrel": {k: v for k, v in ks.items() if k != "roc"},
        "kestrel_roc": [[round(p["fpr"], 6), round(p["tpr"], 6), p["thr"]] for p in ks["roc"]],  # type: ignore[union-attr]
        "kestrel_rows": [[r["row"], r["gv7_n"], r["trips_12m"], r["oneway_ratio"], r["pay_corp"], r["lead_days"], r["refund_rate"],
                          r["loyalty"], r["label"], r["kestrel_score"], r["rank"]] for r in rows],
        "kestrel_cols": ["row", "gv7_n", "trips_12m", "oneway_ratio", "pay_corp", "lead_days", "refund_rate", "loyalty", "label", "kestrel_score", "rank"],
        "capture_scan": caps,
        "train": tr, "r1": r1_values(), "r1_curve": r1_curve(), "r2": r2_values(), "r3": r3_values(), "r3_curve": r3_curve(),
        "insurance": INS,
        "ship": {"nodes": NODES, "edges": EDGES, "routes": ROUTES, "cams": CAMS, "gt_pos": GT_POS, "start": START, "ring_start": RING_START,
                 "tables": sh, "w_lane": W_LANE, "det_lane": DET_LANE},
        "dropout": {"prior": DROP_PRIOR, "lik": DROP_LIK, "telemetry": TELEMETRY,
                    "posteriors": {k: drop_posterior(v) for k, v in DROP_SETS.items()}},
        "harbor": {"nodes": HARBOR_NODES, "segments": seg_table(), "r5": r5_values(),
                   "bridge": {"rain_258": bridge_calc(25.8), "dry_258": bridge_calc(25.8, False), "rain_270": bridge_calc(27.0),
                              "rain_2605": bridge_calc(26.05), "rain_2630": bridge_calc(26.3)},
                   "race": race_tables(), "residuals": rain_residuals(), "branches": harbor_branches(),
                   "fixed_draws": FIXED_DRAWS, "tram_times": TRAM_TIMES},
        "sp4a_cases": cases,
        "habit": {"reference": habit(), "model": habit({"P3": "alley", "D6": "canal"})},
    }
    return truth


def py_check_rows(t: Dict[str, object]) -> List[Tuple[str, str, float]]:
    rows: List[Tuple[str, str, float]] = []

    def add(sec: str, key: str, v: float) -> None:
        rows.append((sec, key, float(v)))
    k = t["kestrel"]  # type: ignore[assignment]
    for key in ("auc", "auc_gv0_vs_neg", "auc_ablation", "brier", "ece", "pos_gv_min", "neg_max", "neg_min", "n_pos_gv", "n_gv0_pos", "roc_n"):
        add("kestrel", key, k[key])  # type: ignore[index]
    for cm in ("cm05", "cm08"):
        for key in ("TP", "FN", "FP", "TN", "sens", "spec", "ppv", "acc"):
            add("kestrel", f"{cm}.{key}", k[cm][key])  # type: ignore[index]
    for c in k["calibration"]:  # type: ignore[index]
        add("kestrel", f"cal{c['bin']:02d}.n", c["n"])
        add("kestrel", f"cal{c['bin']:02d}.pos", c["pos"])
        if c["n"]:
            add("kestrel", f"cal{c['bin']:02d}.mean", c["mean_score"])
            add("kestrel", f"cal{c['bin']:02d}.obs", c["obs_rate"])
    for key in ("rank_hi", "score_hi", "row_hi", "rank_lo", "score_lo", "row_lo", "gap"):
        add("kestrel", f"cliff.{key}", k["cliff"][key])  # type: ignore[index]
    for c in k["cases"]:  # type: ignore[index]
        add("kestrel", f"case{c['row']}.score", c["score"])
    for p in k["roc_key"]:  # type: ignore[index]
        add("kestrel", f"roc@{p['thr']}.fpr", p["fpr"])
        add("kestrel", f"roc@{p['thr']}.tpr", p["tpr"])
    for n, c in t["capture_scan"].items():  # type: ignore[union-attr]
        add("r6", f"cap{n}.mid_cnt", c["mid_cnt"])
        add("r6", f"cap{n}.max_gap", c["max_gap"])
        add("r6", f"cap{n}.min_score", c["min_score"])
    tr = t["train"]["forecasts"]  # type: ignore[index]
    for name, f in tr.items():
        for key in ("arr", "sd_arr", "lib", "sd_lib", "lo90", "hi90", "p2205", "gang", "p_gang_2158"):
            add("train", f"{name}.{key}", f[key])
    for key in ("mean_delta3", "sample_sd3", "mean_resid3", "z_resid3", "p_one_sided", "tau3_post_mean"):
        add("train", f"diag.{key}", t["train"]["diag"][key])  # type: ignore[index]
    for sec in ("r1", "r2", "r3"):
        for key, v in t[sec].items():  # type: ignore[union-attr]
            add(sec, key, v)
    sh = t["ship"]["tables"]  # type: ignore[index]
    for blk in ("P1", "P1_m1", "P1_m0", "P2", "P2_m1", "P3", "P4", "P4_cam"):
        for opt, v in sh[blk].items():
            if isinstance(v, dict):
                for p, x in v.items():
                    if isinstance(x, float):
                        add("ship", f"{blk}.{opt}.{p}", x)
            else:
                add("ship", f"{blk}.{opt}", v)
    for key in ("T_6CA_stay", "converge_6CA_5PA", "ex1_next_6CA", "ex1_risk_6CA"):
        add("ship", key, sh[key])
    for c, v in sh["T_6PA"].items():
        add("ship", f"T_6PA.{c}", v)
    for name, post in t["dropout"]["posteriors"].items():  # type: ignore[index]
        for lab, v in zip(("bulkhead", "jammer", "battery"), post):
            add("r4", f"{name}.{lab}", v)
    hb = t["harbor"]  # type: ignore[assignment]
    for s in hb["segments"]:  # type: ignore[index]
        for key in ("dry_med", "dry_lo", "dry_hi", "rain_med", "rain_lo", "rain_hi", "fixed", "z_dry", "z_rain"):
            add("harbor", f"{s['seg']}.{key}", s[key])
    for key, v in hb["r5"].items():  # type: ignore[index]
        add("r5", key, v)
    for name, b in hb["bridge"].items():  # type: ignore[index]
        for key in ("p_after30", "p_open", "e_wait", "p_scrape"):
            add("bridge", f"{name}.{key}", b[key])
    for key, v in hb["race"].items():  # type: ignore[index]
        add("race", key, v)
    rr = hb["residuals"]  # type: ignore[index]
    for n in (4, 5, 6, 7):
        add("harbor", f"rbar{n}", rr[f"rbar{n}"])
        add("harbor", f"se{n}", rr[f"se{n}"])
    return rows


def inputs_rows(t: Dict[str, object]) -> List[List[object]]:
    out: List[List[object]] = [["table", "key", "v1", "v2", "num"]]
    for n in NODES:
        out.append(["node", n, lane(n), "", 0])
    for a, b in EDGES:
        out.append(["edge", f"{a}-{b}", a, b, 0])
    for k, v in W_LANE.items():
        out.append(["w_lane", k, "", "", v])
    for k, v in DET_LANE.items():
        out.append(["det_lane", k, "", "", v])
    for k, r in ROUTES.items():
        out.append(["route", k, " ".join(r), "", len(r)])
    for k, r in CAMS.items():
        out.append(["cam", k, " ".join(r), "", len(r)])
    for p in PURSUERS:
        out.append(["start", p, START.get(p, RING_START[2]), "", 0])
        out.append(["gt_pos", p, " ".join(GT_POS[p]), "", 0])
    for i, lab in enumerate(("bulkhead", "jammer", "battery")):
        out.append(["drop_prior", lab, "", "", DROP_PRIOR[i]])
        for f, l in DROP_LIK.items():
            out.append(["drop_lik", f"{f}.{lab}", f, lab, l[i]])
    for name, feats in DROP_SETS.items():
        out.append(["drop_set", name, " ".join(feats), "", len(feats)])
    for row in TELEMETRY:
        out.append(["telemetry", f"t{row[0]:02d}", f"{row[1]} {row[2]} {row[3]} {row[5]}", "", row[4]])
    for k, (a, b, m, s, rho, z) in SEGS.items():
        out.append(["seg", k, a, b, m])
        out.append(["seg_sd", k, "", "", s])
        out.append(["seg_rho", k, "", "", rho])
        out.append(["seg_z", k, "", "", z])
    for k, v in (("M_rain", M_RAIN), ("S_rain", S_RAIN), ("D_mu", D_MU), ("D_sd", D_SD), ("D_min", D_MIN), ("simpson_n", SIMPSON_N)):
        out.append(["harbor_par", k, "", "", v])
    for name, b in t["harbor"]["bridge"].items():  # type: ignore[index]
        out.append(["bridge_dep", name, "rain" if not name.startswith("dry") else "dry", "", b["dep"]])
    for s, tm, late in SCHED:
        out.append(["train", s, tm, "", late])
    for k, v in INS.items():
        out.append(["ins", k, "", "", v])
    return out


BUILD_DIR = Path(__file__).resolve().parents[1]
GAME_DATA = BUILD_DIR / "game" / "public" / "data" / "sp4_truth.json"
PY_CHECK = BUILD_DIR / "stats_py" / "sp4_py_check.csv"
R_VAL = BUILD_DIR / "stats_r" / "kestrel_val600.csv"
R_INPUTS = BUILD_DIR / "stats_r" / "sp4_ref_inputs.csv"


def _jsonable(x):  # noqa: ANN001, ANN201
    if isinstance(x, dict):
        return {str(k): _jsonable(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [_jsonable(v) for v in x]
    if isinstance(x, (np.floating,)):
        return float(x)
    if isinstance(x, (np.integer,)):
        return int(x)
    if isinstance(x, float):
        return round(x, 12) if math.isfinite(x) else None
    return x


def main() -> None:
    truth = build()
    truth["harbor"]["mc_reference"] = harbor_mc(200000)  # type: ignore[index]
    truth["harbor"]["mc_model"] = harbor_mc(200000, {"d6": "canal"})  # type: ignore[index]
    truth["harbor"]["conditional"] = conditional_mc()  # type: ignore[index]
    gb = cv_auc_gb(kestrel_validation())
    truth["kestrel"]["cv_auc_gb_recomputed"] = gb  # type: ignore[index]
    GAME_DATA.write_text(json.dumps(_jsonable(truth), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    with PY_CHECK.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["section", "key", "py_value"])
        for s, k, v in py_check_rows(truth):
            w.writerow([s, k, repr(v)])
    rows = kestrel_validation()
    with R_VAL.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        cols = ["row", *FEATURES, "label", "kestrel_score", "gt_kind", "rank"]
        w.writerow(cols)
        for r in rows:
            w.writerow([r[c] for c in cols])
    with R_INPUTS.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        for r in inputs_rows(truth):
            w.writerow(r)
    print(f"wrote {GAME_DATA.name}, {PY_CHECK.name}, {R_VAL.name}, {R_INPUTS.name}")


if __name__ == "__main__":
    main()
