"""SP5《捷徑》／CH5 精確統計模型（Python 真理層）。

全程純合成規則資料，與 CH4 紅隼驗證表逐列一致：

- 600 列驗證表 val 與緊接同一亂數流的 3,500 人港區人口 reg（40 officer、80 civil、3,380 traveler）：
  numpy.random.default_rng(20261121)，V2 SP5 §3.4 canon 產生器逐字沿用（欄位產生順序即亂數取用順序）。
- 輔助種子 default_rng(20261123)：label_src（C 46／P 254）與 20 名示範對象（第 94 列固定配
  LIND|OSCAR|1972-06-02，CRC32 = cd9d78c4；其餘 19 名配 V2 誘餌鍵）。
- R1 交叉表與分組均分、R2 消融（7 個特徵開關 128 種組合）與單變數 logit 迴歸、10 參數仿製 OLS、
  R3 港區 PPV、B06 CRC32、R4 Poisson-binomial 與努兒概似比、R5 芬克貝氏天平與留一敏感度、
  R6 克羅爾補登 0 到 3 筆、PARTIAL 截斷（n = 266 / 200 / 400）。

狀態（2026-12-14，第二輪第一批之後；本檔計算未改）：
- 歷史：R4 的 Poisson-binomial 與努兒概似比（sp5_truth.json 的 blue）、R5 的芬克天平固定數字
  （fink.post_*）已移出遊戲主線，留作紀錄。遊戲的 R4、R5 改用玩家自己的十二手紀錄即時計算，
  只沿用 fink.cards 的判斷值。
- 其餘項目仍是現役。

執行本檔即產出：
  BUILD/game/public/data/sp5_truth.json、BUILD/stats_py/sp5_py_check.csv、
  BUILD/stats_r/sp5_val600.csv、BUILD/stats_r/sp5_region_gv7.csv
"""
from __future__ import annotations

import csv
import json
import math
import zlib
from fractions import Fraction
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np

SEED = 20261121
AUX_SEED = 20261123
OSCAR_IDX = 93                      # 產生順序第 93 列＝表格第 94 列
OSCAR_KEY = "LIND|OSCAR|1972-06-02"  # 54 歲（2026-11-22），DESIGN_LOCK 鎖定
DECOYS = (
    "HALVARD|MATTIAS|1979-02-11", "STRAND|ELIN|1986-09-30", "NYGREN|PAAVO|1971-12-04",
    "OSTERBERG|KAJSA|1990-05-17", "VALK|HENDRIK|1968-08-23", "LINDQVIST|SAGA|1984-01-29",
    "RASK|TOBIAS|1977-11-08", "ENGEL|MARIT|1981-03-14", "BRANDT|JONAS|1974-06-26",
    "HOLM|ASTRID|1988-10-02", "FALKMAN|ROLF|1965-04-19", "DAHL|IDA|1992-07-07",
    "KORVEN|ANSEL|1980-12-21", "MOBERG|LIV|1976-02-02", "SKOG|EMIL|1985-08-15",
    "TALLROTH|BIRGIT|1970-09-09", "UNGER|NILS|1983-06-12", "WIKSTEN|HANNA|1987-04-04",
    "AREN|LUKAS|1973-10-31",
)
FEATURES = ("gv7_n", "trips_12m", "oneway_ratio", "pay_corp", "lead_days", "refund_rate", "loyalty")
EXCERPT_ROWS = (248, 62, 290, 55, 109, 176, 182, 124, 94, 282, 427, 2, 4, 301, 304)
THR = 0.8

ROOT = Path(__file__).resolve().parent
BUILD = ROOT.parent


# ============================================================================= 1. canon 產生器
def kestrel_logit(d: Dict[str, np.ndarray]) -> np.ndarray:
    return (-4.6 + 3.2 * (d["gv7_n"] >= 1) + 1.2 * np.minimum(d["gv7_n"], 3) + 0.10 * d["trips_12m"]
            + 1.5 * d["oneway_ratio"] + 0.8 * d["pay_corp"] - 0.05 * d["lead_days"])


def sig(x):  # noqa: ANN001
    return 1.0 / (1.0 + np.exp(-x))


def make(rng: np.random.Generator, n: int, kind: str) -> Dict[str, np.ndarray]:
    """V2 SP5 §3.4 canon 產生器（逐字沿用，不得調換欄位順序）。"""
    d: Dict[str, np.ndarray] = {}
    if kind == "officer":
        d["gv7_n"] = np.where(rng.random(n) < 0.93, 1 + rng.poisson(2.2, n), 0)
        d["trips_12m"] = rng.poisson(10, n)
        d["oneway_ratio"] = np.round(rng.beta(3, 7, n), 2)
        d["pay_corp"] = (rng.random(n) < 0.95).astype(int)
        d["lead_days"] = np.round(rng.lognormal(np.log(7), 0.6, n)).astype(int)
    elif kind == "civil":
        d["gv7_n"] = 1 + rng.poisson(2.0, n)
        d["trips_12m"] = rng.poisson(9, n)
        d["oneway_ratio"] = np.round(rng.beta(2.6, 7.4, n), 2)
        d["pay_corp"] = (rng.random(n) < 0.95).astype(int)
        d["lead_days"] = np.round(rng.lognormal(np.log(8), 0.6, n)).astype(int)
    else:  # traveler
        d["gv7_n"] = np.zeros(n, dtype=int)
        d["trips_12m"] = rng.poisson(9, n)
        d["oneway_ratio"] = np.round(rng.beta(2.6, 7.4, n), 2)
        d["pay_corp"] = (rng.random(n) < 0.85).astype(int)
        d["lead_days"] = np.round(rng.lognormal(np.log(8), 0.6, n)).astype(int)
    d["refund_rate"] = np.round(rng.beta(1, 9, n), 2)
    d["loyalty"] = (rng.random(n) < 0.4).astype(int)
    return d


def _cat(parts: Sequence[Dict[str, np.ndarray]]) -> Dict[str, np.ndarray]:
    return {k: np.concatenate([p[k] for p in parts]) for k in parts[0]}


def score_of(d: Dict[str, np.ndarray]) -> np.ndarray:
    return np.round(sig(kestrel_logit(d)), 3)


def generate() -> Tuple[Dict[str, np.ndarray], Dict[str, np.ndarray]]:
    """回傳 (val, reg) 欄位字典；兩者共用同一個 canon 亂數流，reg 緊接在 val 之後產生。"""
    rng = np.random.default_rng(SEED)
    val = _cat([make(rng, 300, "officer"), make(rng, 300, "traveler")])
    reg = _cat([make(rng, 40, "officer"), make(rng, 80, "civil"), make(rng, 3380, "traveler")])
    val["label"] = np.array([1] * 300 + [0] * 300)
    val["kestrel_score"] = score_of(val)
    val["gt_logit"] = kestrel_logit(val)
    reg["gt_kind"] = np.array(["officer"] * 40 + ["civil"] * 80 + ["traveler"] * 3380)
    reg["kestrel_score"] = score_of(reg)
    return val, reg


def crc_hex(key: str) -> str:
    return f"{zlib.crc32(key.encode('utf-8')) & 0xFFFFFFFF:08x}"


def crc_key(surname: str, given: str, dob: str) -> str:
    return f"{surname}|{given}|{dob}"


def validation_rows() -> List[Dict[str, object]]:
    """600 列驗證表（含 row、rank、label_src、demo_ref、gt_key）。"""
    val, _ = generate()
    rows: List[Dict[str, object]] = []
    for i in range(600):
        r: Dict[str, object] = {"row": i + 1}
        for k in FEATURES:
            v = val[k][i]
            r[k] = float(v) if k in ("oneway_ratio", "refund_rate") else int(v)
        r["label"] = int(val["label"][i])
        r["kestrel_score"] = float(val["kestrel_score"][i])
        r["gt_kind"] = "officer" if i < 300 else "traveler"
        r["gt_logit"] = float(val["gt_logit"][i])
        r["label_src"] = ""
        r["demo_ref"] = ""
        r["gt_key"] = ""
        rows.append(r)
    order = sorted(range(600), key=lambda i: (-float(rows[i]["kestrel_score"]), i))  # type: ignore[arg-type]
    for rank, i in enumerate(order, start=1):
        rows[i]["rank"] = rank
    # ---- 輔助種子：label_src 與示範對象（不使用 canon 亂數流）
    r2 = np.random.default_rng(AUX_SEED)
    pos_gv = np.array([i for i in range(300) if int(rows[i]["gv7_n"]) >= 1 and i != OSCAR_IDX])  # type: ignore[arg-type]
    pick = set(int(x) for x in r2.choice(pos_gv, 25, replace=False))
    for i in range(300):
        rows[i]["label_src"] = "C" if int(rows[i]["gv7_n"]) == 0 or i in pick else "P"  # type: ignore[arg-type]
    cand_pos = np.array([i for i in range(300) if float(rows[i]["kestrel_score"]) >= 0.9 and i != OSCAR_IDX])  # type: ignore[arg-type]
    dpos = [int(x) for x in r2.choice(cand_pos, 11, replace=False)]
    dneg = [int(x) for x in r2.choice(np.arange(300, 600), 8, replace=False)]
    demo = [OSCAR_IDX] + dpos + dneg
    for idx, key in zip(demo, (OSCAR_KEY,) + DECOYS):
        rows[idx]["demo_ref"] = crc_hex(key)
        rows[idx]["gt_key"] = key
        rows[idx]["demo_order"] = demo.index(idx) + 1
    return rows


# ============================================================================= 2. 基本統計
def auc(pos: Sequence[float], neg: Sequence[float]) -> float:
    """Mann-Whitney AUC（同分算一半），精確整數計數。"""
    ns = np.sort(np.asarray(neg, dtype=float))
    p = np.asarray(pos, dtype=float)
    lt = int(np.searchsorted(ns, p, side="left").sum())
    le = int(np.searchsorted(ns, p, side="right").sum())
    return (lt + 0.5 * (le - lt)) / (len(p) * len(ns))


def logit(s: float) -> float:
    return math.log(s / (1.0 - s))


def cols(rows: List[Dict[str, object]]) -> Dict[str, np.ndarray]:
    out = {k: np.array([r[k] for r in rows]) for k in FEATURES + ("label", "kestrel_score", "row", "rank")}
    out["label_src"] = np.array([r["label_src"] for r in rows])
    return out


def ablation_table(c: Dict[str, np.ndarray]) -> List[Dict[str, object]]:
    """7 個特徵開關的全部 128 種組合：被關掉的欄位設為 0，以真值函數重新評分（四捨五入到千分位）後的 AUC。"""
    out = []
    for mask in range(128):
        d = {k: c[k].copy() for k in FEATURES}
        off = [k for j, k in enumerate(FEATURES) if mask >> j & 1]
        for k in off:
            d[k] = np.zeros_like(d[k])
        s = score_of(d)
        out.append({"mask": mask, "off": off, "auc": auc(s[:300], s[300:])})
    return out


def design(c: Dict[str, np.ndarray], sel: np.ndarray, kind: str = "cat") -> np.ndarray:
    g = c["gv7_n"][sel]
    base = [np.ones(int(sel.sum()))]
    if kind == "cat":
        base += [(g == 1).astype(float), (g == 2).astype(float), (g >= 3).astype(float)]
    elif kind == "cat_rel":  # PARTIAL：沒有 0 筆 GV-7 的列，截距即 1 筆的基準
        base += [(g == 2).astype(float), (g >= 3).astype(float)]
    elif kind == "cat_rel2":  # PARTIAL n=200：連 1 筆都沒有，截距即 2 筆的基準
        base += [(g >= 3).astype(float)]
    else:  # 錯誤示範：gv7_n 當線性
        base += [g.astype(float)]
    for k in ("trips_12m", "oneway_ratio", "pay_corp", "lead_days", "refund_rate", "loyalty"):
        base.append(c[k][sel].astype(float))
    return np.column_stack(base)


def ols(X: np.ndarray, y: np.ndarray) -> Tuple[np.ndarray, float]:
    q, r = np.linalg.qr(X)
    beta = np.linalg.solve(r, q.T @ y)
    resid = y - X @ beta
    r2 = 1.0 - float(resid @ resid) / float(((y - y.mean()) ** 2).sum())
    return beta, r2


MIMIC_NAMES = ("intercept", "gv7_1", "gv7_2", "gv7_3p", "trips_12m", "oneway_ratio", "pay_corp", "lead_days", "refund_rate", "loyalty")
LINEAR_NAMES = ("intercept", "gv7_n", "trips_12m", "oneway_ratio", "pay_corp", "lead_days", "refund_rate", "loyalty")
KROLL = {"trips_12m": 3, "oneway_ratio": 0.10, "pay_corp": 0, "lead_days": 20, "refund_rate": 0.0, "loyalty": 0}


def mid_mask(c: Dict[str, np.ndarray], sel: Optional[np.ndarray] = None) -> np.ndarray:
    s = c["kestrel_score"]
    m = (s >= 0.01) & (s <= 0.99)
    return m if sel is None else (m & sel)


def mimic(c: Dict[str, np.ndarray], sel: Optional[np.ndarray] = None, kind: str = "cat") -> Dict[str, object]:
    m = mid_mask(c, sel)
    y = np.array([logit(float(v)) for v in c["kestrel_score"][m]])
    beta, r2 = ols(design(c, m, kind), y)
    allsel = np.ones(600, dtype=bool) if sel is None else sel
    pred = sig(design(c, allsel, kind) @ beta)
    mae = float(np.mean(np.abs(pred - c["kestrel_score"][allsel])))
    names = (MIMIC_NAMES if kind == "cat" else LINEAR_NAMES if kind == "lin"
             else ("g1_base", "g2_rel", "g3p_rel") + MIMIC_NAMES[4:] if kind == "cat_rel" else ("g2_base", "g3p_rel") + MIMIC_NAMES[4:])
    return {"coef": dict(zip(names, [float(b) for b in beta])), "r2": r2, "n": int(m.sum()), "mae": mae, "pred": pred}


def kroll_scores(coef: Dict[str, float]) -> List[float]:
    """R6：克羅爾（trips 3、oneway 0.10、pay 0、lead 20）補登 0 到 3 筆 GV-7 的仿製分數。"""
    base = coef["intercept"] + coef["trips_12m"] * 3 + coef["oneway_ratio"] * 0.10 + coef["lead_days"] * 20
    add = (0.0, coef["gv7_1"], coef["gv7_2"], coef["gv7_3p"])
    return [1.0 / (1.0 + math.exp(-(base + a))) for a in add]


def kroll_linear(coef: Dict[str, float], n: int) -> float:
    l = coef["intercept"] + coef["gv7_n"] * n + coef["trips_12m"] * 3 + coef["oneway_ratio"] * 0.10 + coef["lead_days"] * 20
    return 1.0 / (1.0 + math.exp(-l))


def kroll_true(n: int) -> float:
    d = {"gv7_n": np.array([n]), "trips_12m": np.array([3]), "oneway_ratio": np.array([0.10]), "pay_corp": np.array([0]), "lead_days": np.array([20])}
    return float(sig(kestrel_logit(d))[0])


# ============================================================================= 3. 港區人口
def region_table(reg: Dict[str, np.ndarray]) -> Dict[str, object]:
    kind = reg["gt_kind"]
    s = reg["kestrel_score"]
    hold = reg["gv7_n"] > 0
    flag = s >= THR
    ours = (kind == "officer")
    civ = (kind == "civil")
    tp = int((ours & hold & flag).sum())
    fp_c = int((civ & flag).sum())
    fp_t = int(((kind == "traveler") & flag).sum())
    n_flag = int(flag.sum())
    return {
        "n": int(len(s)), "holders": int(hold.sum()), "ours_hold": int((ours & hold).sum()), "civil_hold": int((civ & hold).sum()),
        "ours_total": int(ours.sum()), "flagged": n_flag, "flag_ours": tp, "flag_civil": fp_c, "flag_traveler": fp_t,
        "ppv": tp / n_flag, "sens_ours": tp / int(ours.sum()), "traveler_max": float(s[kind == "traveler"].max()),
        "civil_min_flagged_score": float(s[civ & flag].min()), "civil_max_unflagged_score": float(s[civ & ~flag].max()),
    }


# ============================================================================= 4. 藍廳（SP3 參考局，精確分數）
BLUE_P = [Fraction(16, 35), Fraction(4, 17), Fraction(5, 11), Fraction(8, 31), Fraction(1, 3), Fraction(7, 29),
          Fraction(11, 27), Fraction(4, 13), Fraction(3, 8), Fraction(7, 23), Fraction(4, 11), Fraction(3, 10)]
BLUE_Q = [Fraction(424, 595), Fraction(208, 583), Fraction(247, 400), Fraction(212, 465), Fraction(205, 319), Fraction(31, 82),
          Fraction(77, 117), Fraction(236, 525), Fraction(57, 92), Fraction(371, 836), Fraction(19, 45), Fraction(99, 190)]
BLUE_Y = [1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1]
MAIN_P = [Fraction(4, 5), Fraction(10, 17), Fraction(8, 31), Fraction(11, 15), Fraction(19, 29), Fraction(15, 28), Fraction(8, 27),
          Fraction(7, 13), Fraction(16, 25), Fraction(17, 24), Fraction(10, 23), Fraction(2, 11), Fraction(1, 3), Fraction(1, 5),
          Fraction(2, 19), Fraction(13, 18), Fraction(2, 17), Fraction(13, 16), Fraction(4, 5), Fraction(2, 7), Fraction(2, 3)]
MAIN_Y = [1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1]


def poisson_binomial(p: Sequence[float]) -> List[float]:
    f = [1.0]
    for x in p:
        g = [0.0] * (len(f) + 1)
        for m, v in enumerate(f):
            g[m] += v * (1.0 - x)
            g[m + 1] += v * x
        f = g
    return f


def tail(p: Sequence[float], x: int) -> float:
    f = poisson_binomial(p)
    return sum(f[x:])


def binom_upper(n: int, x: int, p: float = 0.5) -> float:
    """P(W >= x)，W ~ Binom(n, p)。"""
    return sum(math.comb(n, k) * p ** k * (1 - p) ** (n - k) for k in range(x, n + 1))


def blue_room() -> Dict[str, object]:
    p = [float(v) for v in BLUE_P]
    q = [float(v) for v in BLUE_Q]
    y = BLUE_Y
    f = poisson_binomial(p)
    lr_vec = [(qq / pp) if yy == 1 else ((1 - qq) / (1 - pp)) for pp, qq, yy in zip(p, q, y)]
    cum_lr = list(np.cumprod(lr_vec))
    cum_tail = [tail(p[:k], sum(y[:k])) for k in range(1, 13)]
    pm = [float(v) for v in MAIN_P]
    return {
        "p": p, "q": q, "y": y, "wins": sum(y), "exp_wins": sum(p), "tail": sum(f[9:]), "p_eq9": f[9], "tail10": sum(f[10:]),
        "mid_p": sum(f[10:]) + 0.5 * f[9], "pb": f, "lr_vec": lr_vec, "cum_lr": [float(v) for v in cum_lr], "lr": float(np.prod(lr_vec)),
        "lr_flipped": float(np.prod([1 / v for v in lr_vec])), "cum_tail": cum_tail, "naive": binom_upper(12, 9),
        "exp_q": sum(q), "tail_q": tail(q, 9),
        "main_p": pm, "main_y": MAIN_Y, "main_wins": sum(MAIN_Y), "main_exp": sum(pm), "main_tail": tail(pm, sum(MAIN_Y)),
    }


# ============================================================================= 5. 芬克假說天平
EV = (  # id, 中文, P(E|H1), P(E|H2)
    ("EV-1", "藍廳放水", 0.15, 0.90),
    ("EV-2", "樓下守衛與昨晚不動保全", 0.70, 0.90),
    ("EV-3", "名單 23:40 修改，月台事件後 95 分鐘", 0.30, 0.95),
)
EV4 = ("EV-4", "沒贏夠也被邀請", 0.80, 0.95)
PRIOR_H1 = 0.30


def posterior(cards: Sequence[Tuple[str, str, float, float]], prior: float = PRIOR_H1, flipped: bool = False) -> float:
    odds0 = prior / (1 - prior)
    lr = float(np.prod([c[3] / c[2] for c in cards])) if cards else 1.0
    o = odds0 * lr if flipped else odds0 / lr
    return o / (1 + o)


def fink() -> Dict[str, object]:
    base = list(EV)
    four = base + [EV4]
    lr = [c[3] / c[2] for c in base]
    out: Dict[str, object] = {
        "cards": [{"id": c[0], "zh": c[1], "p_h1": c[2], "p_h2": c[3], "lr": c[3] / c[2]} for c in four],
        "lr_prod": float(np.prod(lr)), "post_all": posterior(base), "post_flipped": posterior(base, flipped=True),
        "post_four": posterior(four),
    }
    for j, c in enumerate(base):
        out[f"post_no{j + 1}"] = posterior([x for x in base if x is not c])
    for j, c in enumerate(four):
        out[f"post4_no{j + 1}"] = posterior([x for x in four if x is not c])
    # 事前敏感度：三張全放，事後剛好 0.1 時的事前 P(H1)
    o_need = (0.1 / 0.9) * out["lr_prod"]  # type: ignore[operator]
    out["prior_breakeven"] = o_need / (1 + o_need)
    return out


# ============================================================================= 5b. 第二輪 R1、R2：照第四章抓到的列數算
CAPTURE_NS = (600, 450, 300, 280, 266, 230, 200)
CAPTURE_MIN_ROWS = 200


def capture_compare(rows: List[Dict[str, object]], n: int) -> Dict[str, object]:
    """第五章第二輪的 R1、R2 用玩家第四章抓到的那幾列（依分數名次的前 n 名）。
    不到 200 列時用前 200 列算（CH5_ALL 第 7 節場一的退路：再少的話 R2 會算不出來或結論反過來）。
    R1：label 與 gv7_n > 0 的四格、一般旅客裡用過 GV-7 的人數。
    R2：分數嚴格在 0.01 到 0.99 之間的列，分數的對數勝算各對 GV-7 筆數（三筆以上記 3）、一年出差次數做單變數最小平方法的 R²。"""
    used = max(int(n), CAPTURE_MIN_ROWS)
    ranked = sorted(rows, key=lambda r: int(r["rank"]))[:used]  # type: ignore[arg-type]
    lab = np.array([int(r["label"]) for r in ranked])  # type: ignore[arg-type]
    g = np.array([int(r["gv7_n"]) for r in ranked])  # type: ignore[arg-type]
    s = np.array([float(r["kestrel_score"]) for r in ranked])  # type: ignore[arg-type]
    trips = np.array([float(r["trips_12m"]) for r in ranked])  # type: ignore[arg-type]
    mid = (s > 0.01) & (s < 0.99)
    ls = np.log(s[mid] / (1.0 - s[mid]))

    def r2_of(x: np.ndarray) -> float:
        return ols(np.column_stack([np.ones(int(mid.sum())), x]), ls)[1]

    return {
        "n": int(n), "used": used,
        "neg": int((lab == 0).sum()), "pos": int((lab == 1).sum()),
        "neg_gv": int(((lab == 0) & (g > 0)).sum()), "neg_nogv": int(((lab == 0) & (g == 0)).sum()),
        "pos_gv": int(((lab == 1) & (g > 0)).sum()), "pos_nogv": int(((lab == 1) & (g == 0)).sum()),
        "n_mid": int(mid.sum()),
        "r2_gv7": r2_of(np.minimum(g[mid], 3).astype(float)),
        "r2_trip": r2_of(trips[mid]),
    }


# ============================================================================= 6. 截斷擷取（PARTIAL）
def partial(rows: List[Dict[str, object]], n: int) -> Dict[str, object]:
    c = cols(rows)
    sel = c["rank"] <= n
    g = c["gv7_n"][sel]
    lab = c["label"][sel]
    out: Dict[str, object] = {
        "n": n, "pos": int(lab.sum()), "neg": int((lab == 0).sum()), "gv_any": int((g >= 1).sum()),
        "g1": int((g == 1).sum()), "g2": int((g == 2).sum()), "g3p": int((g >= 3).sum()),
        "neg_gv": int(((lab == 0) & (g >= 1)).sum()), "min_score": float(c["kestrel_score"][sel].min()),
        "max_score": float(c["kestrel_score"][sel].max()),
        "C": int((c["label_src"][sel] == "C").sum()), "P": int((c["label_src"][sel] == "P").sum()),
        "demo_pos": int(sum(1 for r in rows if r["demo_ref"] and r["label"] == 1 and int(r["rank"]) <= n)),  # type: ignore[arg-type]
    }
    if (g == 0).sum() == 0 and (g == 1).sum() == 0:
        mm = mimic(c, sel, "cat_rel2")
        cf = mm["coef"]  # type: ignore[assignment]
        out["mimic_n"] = mm["n"]
        out["r2"] = mm["r2"]
        out["coef"] = cf
        k = cf["g2_base"] + cf["g3p_rel"] + cf["trips_12m"] * 3 + cf["oneway_ratio"] * 0.10 + cf["lead_days"] * 20  # type: ignore[index]
        out["kroll3"] = 1.0 / (1.0 + math.exp(-k))
    elif (g == 0).sum() == 0:
        mm = mimic(c, sel, "cat_rel")
        cf = mm["coef"]  # type: ignore[assignment]
        out["mimic_n"] = mm["n"]
        out["r2"] = mm["r2"]
        out["coef"] = cf
        m = sel
        other = (cf["trips_12m"] * c["trips_12m"][m] + cf["oneway_ratio"] * c["oneway_ratio"][m] + cf["pay_corp"] * c["pay_corp"][m]  # type: ignore[index]
                 + cf["lead_days"] * c["lead_days"][m] + cf["refund_rate"] * c["refund_rate"][m] + cf["loyalty"] * c["loyalty"][m])  # type: ignore[index]
        out["lower_g1"] = float(sig(cf["g1_base"] + other).min())  # type: ignore[index]
        out["other_range"] = float(np.quantile(other, 0.95) - np.quantile(other, 0.05))
        k = cf["g1_base"] + cf["g3p_rel"] + cf["trips_12m"] * 3 + cf["oneway_ratio"] * 0.10 + cf["lead_days"] * 20  # type: ignore[index]
        out["kroll3"] = 1.0 / (1.0 + math.exp(-k))
    else:
        mm = mimic(c, sel, "cat")
        cf = mm["coef"]  # type: ignore[assignment]
        out["mimic_n"] = mm["n"]
        out["r2"] = mm["r2"]
        out["coef"] = cf
        X0 = design(c, np.ones(600, dtype=bool), "cat")
        X0[:, 1:4] = 0.0
        s_abl = sig(X0 @ np.array([cf[k] for k in MIMIC_NAMES]))  # type: ignore[index]
        out["mimic_ablation_auc"] = auc(s_abl[:300], s_abl[300:])
        out["kroll3"] = kroll_scores(cf)[3]  # type: ignore[arg-type]
    return out


def cliff_weight(rows: List[Dict[str, object]]) -> float:
    """斷崖上（名次 1–279）與斷崖下（280–600）兩群的平均 logit 差（分數皆可由投影片取得）。"""
    up = [logit(float(r["kestrel_score"])) for r in rows if int(r["rank"]) <= 279]  # type: ignore[arg-type]
    lo = [logit(float(r["kestrel_score"])) for r in rows if int(r["rank"]) >= 280]  # type: ignore[arg-type]
    return sum(up) / len(up) - sum(lo) / len(lo)


# ============================================================================= 7. 匯總
IMP_CANON = (  # 替代模型 A（梯度提升）排列重要度，紅隼技術附錄（V2 SP5 §3.7 canon 定值，非本檔重算）
    ("gv7_n", 0.458), ("oneway_ratio", 0.009), ("trips_12m", 0.007), ("refund_rate", 0.007),
    ("lead_days", 0.002), ("loyalty", 0.000), ("pay_corp", 0.000),
)


def build() -> Dict[str, object]:
    rows = validation_rows()
    val, reg = generate()
    c = cols(rows)
    s = c["kestrel_score"]
    y = c["label"]
    g = c["gv7_n"]
    src = c["label_src"]
    pos, neg = s[:300], s[300:]
    abl = ablation_table(c)
    mm = mimic(c)
    lin = mimic(c, kind="lin")
    mid = mid_mask(c)
    ls = np.array([logit(float(v)) for v in s[mid]])
    gcap = np.minimum(g[mid], 3).astype(float)
    b_simple, r2_simple = ols(np.column_stack([np.ones(int(mid.sum())), gcap]), ls)
    C = (src == "C")
    P = (src == "P")
    reg_t = region_table(reg)
    blue = blue_room()
    fk = fink()
    hand6 = auc([0.995, 0.978, 0.092], [0.136, 0.046, 0.019])
    ranked = sorted(rows, key=lambda r: int(r["rank"]))  # type: ignore[arg-type]
    demo = sorted([r for r in rows if r["demo_ref"]], key=lambda r: int(r["demo_order"]))  # type: ignore[arg-type]
    oscar = rows[OSCAR_IDX]
    crc_cases = {
        "ok": OSCAR_KEY, "swap": "OSCAR|LIND|1972-06-02", "lower": "lind|oscar|1972-06-02",
        "slash": "LIND|OSCAR|1972/06/02", "dmy": "LIND|OSCAR|02-06-1972", "oskar": "LIND|OSKAR|1972-06-02",
        "v2_canon": "LIND|OSKAR|1983-06-02", "space": "LIND | OSCAR | 1972-06-02",
    }
    demo_set = {str(r["demo_ref"]) for r in demo}
    crc = {k: {"key": v, "hex": crc_hex(v), "hits": int(crc_hex(v) in demo_set)} for k, v in crc_cases.items()}
    p266, p200, p400 = partial(rows, 266), partial(rows, 200), partial(rows, 400)
    gw = cliff_weight(rows)

    ks_true = [kroll_true(n) for n in range(4)]
    ks_mim = kroll_scores(mm["coef"])  # type: ignore[arg-type]

    r1 = {
        "neg_gv": int(((y == 0) & (g > 0)).sum()), "neg_nogv": int(((y == 0) & (g == 0)).sum()),
        "pos_gv": int(((y == 1) & (g > 0)).sum()), "pos_nogv": int(((y == 1) & (g == 0)).sum()),
        "mean_nogv": float(s[g == 0].mean()), "mean_gv": float(s[g > 0].mean()),
        "max_nogv": float(s[g == 0].max()), "max_nogv_pos": float(s[(g == 0) & (y == 1)].max()),
        "min_gv": float(s[g > 0].min()),
    }
    truth = {
        "meta": {"version": "1.0", "model": "sp5_model.py", "seed": SEED, "aux_seed": AUX_SEED, "thr": THR,
                 "imp_source": "替代模型 A（梯度提升）排列重要度：紅隼技術附錄 canon 定值"},
        "kestrel": {
            "auc": auc(pos, neg), "auc_ablation": abl[1]["auc"], "cm05": {"TP": int(((y == 1) & (s >= 0.5)).sum()), "FP": int(((y == 0) & (s >= 0.5)).sum())},
            "cm08": {"TP": int(((y == 1) & (s >= 0.8)).sum()), "FP": int(((y == 0) & (s >= 0.8)).sum())},
            "auc_C": auc(s[C], neg), "auc_P": auc(s[P], neg), "C": int(C.sum()), "P": int(P.sum()),
            "C_gv": int((C & (g > 0)).sum()), "P_gv": int((P & (g > 0)).sum()),
            "C_hit08": int((C & (s >= 0.8)).sum()), "P_hit08": int((P & (s >= 0.8)).sum()),
            "cliff": {"rank_hi": 279, "score_hi": float(ranked[278]["kestrel_score"]), "row_hi": int(ranked[278]["row"]),  # type: ignore[arg-type]
                      "rank_lo": 280, "score_lo": float(ranked[279]["kestrel_score"]), "row_lo": int(ranked[279]["row"])},  # type: ignore[arg-type]
            "hand6": hand6,
        },
        "ablation": [{"mask": a["mask"], "auc": a["auc"]} for a in abl],
        "features": list(FEATURES),
        "imp": [{"feature": f, "perm_drop": v} for f, v in IMP_CANON],
        "r1": r1,
        "r2": {"n_mid": int(mid.sum()), "intercept": float(b_simple[0]), "slope": float(b_simple[1]), "r2": r2_simple},
        "mimic": {"coef": mm["coef"], "r2": mm["r2"], "n": mm["n"], "mae": mm["mae"],
                  "pred": [round(float(v), 4) for v in mm["pred"]]},  # type: ignore[union-attr]
        "mimic_linear": {"coef": lin["coef"], "mae": lin["mae"], "kroll": [kroll_linear(lin["coef"], n) for n in range(4)]},  # type: ignore[arg-type]
        "kroll": {"profile": KROLL, "mimic": ks_mim, "true": ks_true, "cross_at": next(i for i, v in enumerate(ks_mim) if v >= THR)},
        "region": reg_t,
        "region_gv7": [[("ours" if reg["gt_kind"][i] == "officer" else "civil"), float(reg["kestrel_score"][i]), int(reg["kestrel_score"][i] >= THR), int(reg["gv7_n"][i])]
                       for i in range(len(reg["gt_kind"])) if reg["gv7_n"][i] > 0],
        "demo": [{"order": int(r["demo_order"]), "row": int(r["row"]), "rank": int(r["rank"]), "demo_ref": r["demo_ref"],  # type: ignore[arg-type]
                  "kestrel_score": r["kestrel_score"], "label": r["label"], "gv7_n": r["gv7_n"], "label_src": r["label_src"]} for r in demo],
        "oscar": {"row": int(oscar["row"]), "rank": int(oscar["rank"]), "score": oscar["kestrel_score"], "gv7_n": oscar["gv7_n"],  # type: ignore[arg-type]
                  "label_src": oscar["label_src"], "demo_ref": oscar["demo_ref"], "key": OSCAR_KEY},
        "crc": crc,
        "blue": blue,
        "fink": fk,
        "partial": {"p266": p266, "p200": p200, "p400": p400, "cliff_weight": gw},
        "capture": {str(k): capture_compare(rows, k) for k in CAPTURE_NS},
        "excerpt": list(EXCERPT_ROWS),
        "rows": [[int(r["row"]), int(r["gv7_n"]), int(r["trips_12m"]), float(r["oneway_ratio"]), int(r["pay_corp"]), int(r["lead_days"]),  # type: ignore[arg-type]
                  float(r["refund_rate"]), int(r["loyalty"]), int(r["label"]), float(r["kestrel_score"]), int(r["rank"]), str(r["label_src"])]  # type: ignore[arg-type]
                 for r in rows],
    }
    return truth


def _pnum(x: object) -> object:
    return x


def check_rows(t: Dict[str, object]) -> List[Tuple[str, str, float]]:
    """V01–V21 與 R1–R6 全部可由 R 獨立重算的指標（section, key, value）。"""
    out: List[Tuple[str, str, float]] = []
    add = lambda sec, key, v: out.append((sec, key, float(v)))  # noqa: E731
    k = t["kestrel"]  # type: ignore[index]
    add("v01", "auc", k["auc"])
    add("v02", "auc_ablation_gv7", k["auc_ablation"])
    for a in t["ablation"]:  # type: ignore[union-attr]
        add("ablation", f"mask{a['mask']:03d}", a["auc"])
    add("v04", "tp05", k["cm05"]["TP"]); add("v04", "fp05", k["cm05"]["FP"])
    add("v04", "tp08", k["cm08"]["TP"]); add("v04", "fp08", k["cm08"]["FP"])
    for kk in ("C", "P", "C_gv", "P_gv", "C_hit08", "P_hit08"):
        add("v05", kk, k[kk])
    add("v06", "auc_C", k["auc_C"]); add("v06", "auc_P", k["auc_P"])
    for kk in ("rank_hi", "score_hi", "row_hi", "rank_lo", "score_lo", "row_lo"):
        add("cliff", kk, k["cliff"][kk])
    for kk, v in t["r1"].items():  # type: ignore[union-attr]
        add("r1", kk, v)
    for kk, v in t["r2"].items():  # type: ignore[union-attr]
        add("r2", kk, v)
    mm = t["mimic"]  # type: ignore[index]
    for kk, v in mm["coef"].items():
        add("v17", f"coef.{kk}", v)
    add("v17", "r2", mm["r2"]); add("v17", "n", mm["n"]); add("v17", "mae", mm["mae"])
    ml = t["mimic_linear"]  # type: ignore[index]
    for kk, v in ml["coef"].items():
        add("v18", f"coef.{kk}", v)
    add("v18", "mae", ml["mae"])
    for i, v in enumerate(ml["kroll"]):
        add("v18", f"kroll{i}", v)
    kr = t["kroll"]  # type: ignore[index]
    for i, v in enumerate(kr["mimic"]):
        add("r6", f"kroll_mimic{i}", v)
    for i, v in enumerate(kr["true"]):
        add("r6", f"kroll_true{i}", v)
    add("r6", "cross_at", kr["cross_at"])
    for kk, v in t["region"].items():  # type: ignore[union-attr]
        add("v09", kk, v)
    o = t["oscar"]  # type: ignore[index]
    add("v07", "oscar_row", o["row"]); add("v07", "oscar_rank", o["rank"]); add("v07", "oscar_score", o["score"]); add("v07", "oscar_gv7", o["gv7_n"])
    for kk, v in t["crc"].items():  # type: ignore[union-attr]
        add("crc", f"{kk}.value", int(v["hex"], 16))
        add("crc", f"{kk}.hits", v["hits"])
    for d in t["demo"]:  # type: ignore[union-attr]
        add("demo", f"d{d['order']:02d}.row", d["row"])
        add("demo", f"d{d['order']:02d}.ref", int(str(d["demo_ref"]), 16))
    b = t["blue"]  # type: ignore[index]
    for kk in ("wins", "exp_wins", "tail", "p_eq9", "tail10", "mid_p", "lr", "lr_flipped", "naive", "exp_q", "tail_q", "main_wins", "main_exp", "main_tail"):
        add("v10", kk, b[kk])
    for i, v in enumerate(b["cum_lr"]):
        add("v10b", f"cum_lr{i + 1:02d}", v)
    for i, v in enumerate(b["cum_tail"]):
        add("v10", f"cum_tail{i + 1:02d}", v)
    for i, v in enumerate(b["pb"]):
        add("v10", f"pb{i:02d}", v)
    f = t["fink"]  # type: ignore[index]
    for kk in ("lr_prod", "post_all", "post_flipped", "post_four", "post_no1", "post_no2", "post_no3", "post4_no1", "post4_no2", "post4_no3", "post4_no4", "prior_breakeven"):
        add("v14", kk, f[kk])
    for name, p in t["partial"].items():  # type: ignore[union-attr]
        if name == "cliff_weight":
            add("v12", "cliff_weight", p)
            continue
        for kk, v in p.items():
            if kk == "coef":
                for ck, cv in v.items():
                    add(name, f"coef.{ck}", cv)
            else:
                add(name, kk, v)
    add("v20", "auc_all_equal", auc([0.5] * 300, [0.5] * 300))
    add("v21", "auc_hand6", k["hand6"])
    return out


def write_outputs(t: Dict[str, object]) -> Dict[str, Path]:
    paths = {
        "truth": BUILD / "game" / "public" / "data" / "sp5_truth.json",
        "check": ROOT / "sp5_py_check.csv",
        "val": BUILD / "stats_r" / "sp5_val600.csv",
        "region": BUILD / "stats_r" / "sp5_region_gv7.csv",
    }
    paths["truth"].write_text(json.dumps(t, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    with paths["check"].open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["section", "key", "py_value"])
        for sec, key, v in check_rows(t):
            w.writerow([sec, key, repr(v)])
    rows = validation_rows()
    with paths["val"].open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\n")
        hdr = ["row", "rank"] + list(FEATURES) + ["label", "kestrel_score", "label_src", "demo_ref", "demo_order", "gt_key", "gt_kind"]
        w.writerow(hdr)
        for r in rows:
            w.writerow([r["row"], r["rank"]] + [repr(r[k]) if isinstance(r[k], float) else r[k] for k in FEATURES]
                       + [r["label"], repr(r["kestrel_score"]), r["label_src"], r["demo_ref"], r.get("demo_order", 0), r["gt_key"], r["gt_kind"]])
    _, reg = generate()
    with paths["region"].open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["id"] + list(FEATURES) + ["gt_kind", "kestrel_score"])
        for i in range(len(reg["gt_kind"])):
            w.writerow([i + 1] + [repr(float(reg[k][i])) if k in ("oneway_ratio", "refund_rate") else int(reg[k][i]) for k in FEATURES]
                       + [reg["gt_kind"][i], repr(float(reg["kestrel_score"][i]))])
    return paths


if __name__ == "__main__":
    T = build()
    P_ = write_outputs(T)
    k = T["kestrel"]  # type: ignore[index]
    print(f"AUC {k['auc']:.4f} | ablation {k['auc_ablation']:.4f} | C {k['C']} ({k['C_gv']}) P {k['P']} ({k['P_gv']}) | AUC_C {k['auc_C']:.3f}")
    rg = T["region"]  # type: ignore[index]
    print(f"region holders {rg['holders']} ours {rg['ours_hold']} flagged {rg['flagged']} = {rg['flag_ours']}+{rg['flag_civil']}+{rg['flag_traveler']} PPV {rg['ppv']:.4f}")
    o = T["oscar"]  # type: ignore[index]
    print(f"oscar row {o['row']} rank {o['rank']} score {o['score']} ref {o['demo_ref']} | mimic MAE {T['mimic']['mae']:.5f} kroll {[round(v, 3) for v in T['kroll']['mimic']]}")  # type: ignore[index]
    b = T["blue"]  # type: ignore[index]
    f = T["fink"]  # type: ignore[index]
    print(f"blue tail {b['tail']:.6f} lr {b['lr']:.2f} naive {b['naive']:.4f} main {b['main_tail']:.3f} | fink {f['post_all']:.4f} no1 {f['post_no1']:.4f} four {f['post_four']:.4f}")
    p = T["partial"]  # type: ignore[index]
    print(f"p266 {p['p266']['g1']}/{p['p266']['g2']}/{p['p266']['g3p']} r2 {p['p266']['r2']:.4f} lower {p['p266']['lower_g1']:.3f} range {p['p266']['other_range']:.2f} kroll {p['p266']['kroll3']:.3f} | weight {p['cliff_weight']:.2f}")
    print(f"linear kroll3 {T['mimic_linear']['kroll'][3]:.3f} mae {T['mimic_linear']['mae']:.4f} | r2 simple {T['r2']['r2']:.4f} | check rows {len(check_rows(T))}")  # type: ignore[index]
    for kk, v in P_.items():
        print(f"wrote {v}")
