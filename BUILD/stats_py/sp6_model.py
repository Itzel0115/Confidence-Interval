"""SP6《子午線》／CH6《子午線》（含終章尾聲《燙平的報紙》）精確統計模型（Python 真理層）。

全程純合成規則資料（V2 SP6 §3.4 資料生成機制逐條實作；SP6_BUILD_SPEC v1.0 §4–§5）。

- 6A 下毒：紅隼分數函數（GT §4.1）、8 位賓客 0–3 筆分數表、跨線所需筆數、全部 462 種代幣配置精確枚舉
  （崩盤機率、期望傷害、潰散機率、未崩但傷害 ≥ 3、期望清除筆數）、精確 Pareto 前沿
  （崩盤機率↑、期望傷害↑、期望清除筆數↓）、補救後崩盤機率（＋I2／＋I3，含 I1）；
  FIXED 串流 default_rng([20261122, 98, code(g), n, 0])（與槽序無關）。
- 6B 示範：掃描清單、I1／I2／I3 規則、安全網；I2 重抽串流 default_rng([20261122, 98, code(g), n, 1])。
- 6C 清除競速：意外程度 −log2(s0)、開工延遲 d0、稽核順序、雙軌賽跑；FIXED 串流 default_rng([20261122, 3])；
  常態近似與蒙地卡羅（20 萬次，僅 Python；不列入 R 交叉比對）。
- 6D 主硬碟：B12 定稿表、時移 τ（0.00–4.00，步長 0.05）、±0.3 秒一對一配對、Ochiai 吻合度
  （全部時間以 0.05 秒為單位轉整數，Python 與 R 逐位相同）。
- 6E 另一把椅子：拉普拉斯 θ、三回合習慣分數與排名（6 組 habit 映射）、第一回合貝氏、
  第三回合極小化極大（p*、V*、q*）、二十面骰全部分配的保證上限、FIXED 串流
  default_rng([20261122, 8])（u1, u2, die, u3）與 default_rng([20261122, 8, 3])（v3）。

執行本檔即產出：
  BUILD/game/public/data/sp6_truth.json、BUILD/stats_py/sp6_py_check.csv
"""
from __future__ import annotations

import csv
import itertools
import json
import math
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

import numpy as np

SEED = 20261122
HERE = Path(__file__).resolve().parent
BUILD = HERE.parent
TRUTH_PATH = BUILD / "game" / "public" / "data" / "sp6_truth.json"
CHECK_PATH = HERE / "sp6_py_check.csv"


def pnorm(x: float) -> float:
    return 0.5 * math.erfc(-x / math.sqrt(2.0))


def choose(n: int, k: int) -> int:
    return math.comb(n, k)


def dbinom(k: int, n: int, p: float) -> float:
    return choose(n, k) * p ** k * (1 - p) ** (n - k)


def pbinom_upper(need: int, n: int, p: float) -> float:
    """P(Bin(n, p) >= need)"""
    if need <= 0:
        return 1.0
    if need > n:
        return 0.0
    return 1.0 - sum(dbinom(k, n, p) for k in range(need))


# =============================================================================
# 6A 紅隼分數與賓客
# =============================================================================
#           gv7_n, trips_12m, oneway_ratio, pay_corp, lead_days
FEATURES: Dict[str, Tuple[int, int, float, int, int]] = {
    "O": (3, 8, 0.30, 1, 9),
    "K": (0, 3, 0.10, 0, 20),
    "D": (0, 12, 0.40, 1, 5),
    "P": (0, 24, 0.60, 1, 2),
    "V": (0, 6, 0.10, 1, 30),
    "S": (0, 10, 0.20, 1, 10),
    "R": (0, 15, 0.20, 1, 14),
    "W": (0, 1, 0.00, 0, 40),
}
GUEST_ZH = {
    "O": "奧斯卡・林德",
    "K": "巴斯蒂安・克羅爾",
    "D": "伊沃・達斯克",
    "P": "尼爾斯・佩爾",
    "V": "伊爾莎・范德堡",
    "S": "奧雷爾・塞爾溫",
    "R": "卡西米爾・羅許",
    "W": "安德烈（侍酒師）",
}
WEIGHT = {"K": 5, "D": 3, "P": 2, "V": 3, "R": 1, "W": 3}
CODE = {"K": 1, "D": 2, "P": 3, "V": 4, "R": 5, "W": 6}
PLAN_GUESTS = ["K", "D", "P", "V", "R", "W"]
SCAN_ORDER = ["O", "K", "D", "P", "V", "S", "R"]
P_OK = 0.9
TOKENS = 5
THR_MAIN = 0.80
THR_LOW = 0.50


def kestrel_logit(g: str, k: int) -> float:
    gv7, trips, oneway, corp, lead = FEATURES[g]
    n = gv7 + k
    return (-4.6 + 3.2 * (1 if n >= 1 else 0) + 1.2 * min(n, 3) + 0.10 * trips + 1.5 * oneway
            + 0.8 * corp - 0.05 * lead)


def kestrel_score(g: str, k: int) -> float:
    return 1.0 / (1.0 + math.exp(-kestrel_logit(g, k)))


def score_table() -> Dict[str, List[float]]:
    return {g: [kestrel_score(g, k) for k in range(4)] for g in FEATURES}


def need_for(g: str, thr: float) -> Optional[int]:
    """跨過門檻所需的成功筆數（0–3；紅隼 min(g, 3) 讓第 4 筆以後不加分 → 不可能時回 None）"""
    for k in range(4):
        if kestrel_score(g, k) >= thr:
            return k
    return None


def flagged_at(g: str, k: int, thr: float) -> bool:
    return kestrel_score(g, min(k, 3)) >= thr


def all_allocations(total: int = TOKENS) -> List[Tuple[int, ...]]:
    out = []
    for combo in itertools.product(range(total + 1), repeat=len(PLAN_GUESTS)):
        if sum(combo) <= total:
            out.append(combo)
    return out


def alloc_key(alloc: Sequence[int]) -> str:
    return ",".join(str(a) for a in alloc)


def alloc_label(alloc: Sequence[int]) -> str:
    zh = {"K": "克", "D": "達", "P": "佩", "V": "范", "R": "羅", "W": "侍"}
    parts = [f"{zh[g]}{n}" for g, n in zip(PLAN_GUESTS, alloc) if n > 0]
    return "+".join(parts) if parts else "空"


def outcome_space(alloc: Sequence[int]) -> Iterable[Tuple[Tuple[int, ...], float]]:
    """所有成功筆數組合與其機率（各筆獨立 Bernoulli(0.9)）"""
    ranges = [range(n + 1) for n in alloc]
    for ks in itertools.product(*ranges):
        p = 1.0
        for k, n in zip(ks, alloc):
            p *= dbinom(k, n, P_OK)
        yield ks, p


def demo_flags(ks: Sequence[int], thr: float) -> Tuple[int, int, List[str]]:
    flagged = [g for g, k in zip(PLAN_GUESTS, ks) if flagged_at(g, k, thr)]
    D = sum(WEIGHT[g] for g in flagged)
    return D, len(flagged), flagged


def is_crash(D: int, m: int) -> bool:
    return D >= 5 and m >= 2


def plan_eval(alloc: Sequence[int]) -> Dict[str, float]:
    crash = ed = rout = near = clean = 0.0
    for ks, p in outcome_space(alloc):
        D, m, flagged = demo_flags(ks, THR_MAIN)
        c = is_crash(D, m)
        crash += p * c
        ed += p * D
        rout += p * (c and D >= 8)
        near += p * ((not c) and D >= 3)
        clean += p * sum(k for g, k in zip(PLAN_GUESTS, ks) if g in flagged and g != "V")
    return {"crash": crash, "exp_dmg": ed, "rout": rout, "near_miss": near, "exp_clean": clean}


def remedy_crash(alloc: Sequence[int], use: str) -> float:
    """補救後的崩盤機率（含 I1：至少一個荒謬指認後 +1）。use = 'none' | 'I2' | 'I3'"""
    total = 0.0
    for ks, p in outcome_space(alloc):
        D, m, flagged = demo_flags(ks, THR_MAIN)
        i1 = 1 if m >= 1 else 0
        if is_crash(D + i1, m) or use == "none":
            total += p * is_crash(D + i1, m)
            continue
        if use == "I2":
            # 失敗的每一筆再以 0.9 進來：失敗數 f_g = n_g − k_g，重抽成功 j_g ~ Bin(f_g, 0.9)
            fails = [n - k for n, k in zip(alloc, ks)]
            for js in itertools.product(*[range(f + 1) for f in fails]):
                q = 1.0
                for j, f in zip(js, fails):
                    q *= dbinom(j, f, P_OK)
                ks2 = [k + j for k, j in zip(ks, js)]
                D2, m2, _ = demo_flags(ks2, THR_MAIN)
                total += p * q * is_crash(D2 + (1 if m2 >= 1 else 0), m2)
        else:  # I3
            D3, m3, fl3 = demo_flags(ks, THR_LOW)
            adj = 1 if len(fl3) > len(flagged) else -1
            total += p * is_crash(D3 + (1 if m3 >= 1 else 0) + adj, m3)
    return total


def pareto_front(rows: List[Dict]) -> None:
    """精確 Pareto：崩盤機率↑、期望傷害↑、期望清除筆數↓（容許 1e-12 的浮點誤差視為相等）"""
    eps = 1e-12
    for a in rows:
        dominated = False
        for b in rows:
            if b is a:
                continue
            ge = (b["crash"] >= a["crash"] - eps and b["exp_dmg"] >= a["exp_dmg"] - eps
                  and b["exp_clean"] <= a["exp_clean"] + eps)
            gt = (b["crash"] > a["crash"] + eps or b["exp_dmg"] > a["exp_dmg"] + eps
                  or b["exp_clean"] < a["exp_clean"] - eps)
            if ge and gt:
                dominated = True
                break
        a["front"] = not dominated


def wasted_tokens(alloc: Sequence[int]) -> int:
    """表上看得出不會跨線的代幣：侍酒師全部、需要 3 筆的人放 1–2 筆、超過 need 以外仍算有用（冗餘機率）"""
    w = 0
    for g, n in zip(PLAN_GUESTS, alloc):
        need = need_for(g, THR_MAIN)
        if n == 0:
            continue
        if need is None or n < need:
            w += n
    return w


# ------------------------------------------------------------------ 6A FIXED 串流
def u_import(g: str, n: int, retry: int = 0) -> float:
    return float(np.random.default_rng([SEED, 98, CODE[g], n, retry]).random())


def import_run(alloc: Sequence[int], slots: Optional[Sequence[str]] = None) -> Dict:
    """各筆成敗只依（對象, 第幾筆）決定；slots 只排時刻表（回條行序）"""
    if slots is None:
        slots = [g for g, n in zip(PLAN_GUESTS, alloc) for _ in range(n)]
    seen: Dict[str, int] = {}
    lines = []
    for g in slots:
        seen[g] = seen.get(g, 0) + 1
        u = u_import(g, seen[g])
        lines.append({"g": g, "n": seen[g], "u": u, "ok": u >= 0.10})
    ks = [sum(1 for ln in lines if ln["g"] == g and ln["ok"]) for g in PLAN_GUESTS]
    return {"lines": lines, "k": ks}


# =============================================================================
# 6B 示範
# =============================================================================
def demo_run(alloc: Sequence[int], ks: Sequence[int], i1: bool = True, remedies: Sequence[str] = ()) -> Dict:
    """參考規則：I1 只在至少一個荒謬指認之後計；I2 重抽失敗筆；I3 改 0.50 重判（新增 +1 否則 −1）；仍未崩盤 → 安全網"""
    ks = list(ks)
    thr = THR_MAIN
    D0, m0, fl0 = demo_flags(ks, thr)
    i1_eff = 1 if (i1 and m0 >= 1) else 0
    base_crash = is_crash(D0 + i1_eff, m0)
    adj = 0
    used_i2 = False
    retried: List[Dict] = []
    for r in remedies:
        if r == "I2":
            used_i2 = True
            for gi, g in enumerate(PLAN_GUESTS):
                for n in range(1, alloc[gi] + 1):
                    if u_import(g, n) < 0.10:
                        u2 = u_import(g, n, 1)
                        retried.append({"g": g, "n": n, "u": u2, "ok": u2 >= 0.10})
                        if u2 >= 0.10:
                            ks[gi] += 1
        elif r == "I3":
            before = demo_flags(ks, thr)[2]
            thr = THR_LOW
            after = demo_flags(ks, thr)[2]
            adj += 1 if len(after) > len(before) else -1
    D, m, fl = demo_flags(ks, thr)
    i1_final = 1 if (i1 and (m0 >= 1 or m >= 1)) else 0
    D_total = D + i1_final + adj
    crash = is_crash(D_total, m)
    if base_crash:
        tier = "ROUT" if D_total >= 8 else "COLLAPSE"
    elif crash:
        tier = "REMEDY"
    else:
        tier = "SAFETY_NET"
    scan = []
    for g in SCAN_ORDER:
        if g == "O":
            s = kestrel_score("O", 0)
        elif g == "S":
            s = kestrel_score("S", 0)
        else:
            s = kestrel_score(g, min(ks[PLAN_GUESTS.index(g)], 3))
        scan.append({"g": g, "score": s, "flag": s >= thr})
    return {"k": ks, "thr": thr, "D_base": D0, "m_base": m0, "D": D_total, "m": m, "flagged": fl,
            "tier": tier, "used_i2": used_i2, "retried": retried, "scan": scan,
            "rout": crash and D_total >= 8}


# =============================================================================
# 6C 清除競速
# =============================================================================
def bits_of(g: str) -> float:
    """意外程度：以三位小數的週六表值計 −log2(s0)"""
    return -math.log2(round(kestrel_score(g, 0), 3))


def audit_order(flagged: Sequence[str]) -> List[str]:
    rest = sorted([g for g in flagged if g != "R"], key=lambda g: -bits_of(g))
    return (["R"] if "R" in flagged else []) + rest


def d0_of(m: int, rout: bool, roche: bool, used_i2: bool) -> float:
    d0 = 20.0 if roche else 180.0 - 30.0 * m + (60.0 if rout else 0.0)
    if used_i2:
        d0 -= 30.0
    return max(0.0, d0)


def records_of(flagged: Sequence[str], ks: Sequence[int]) -> List[str]:
    out = []
    for g in audit_order(flagged):
        if g == "V":
            continue
        out += [f"{g}{i}" for i in range(1, ks[PLAN_GUESTS.index(g)] + 1)]
    return out


def default_queue(flagged: Sequence[str], ks: Sequence[int]) -> List[str]:
    """米洛的預設佇列：依現在分數由高到低（同分依意外程度）"""
    gs = [g for g in flagged if g != "V"]
    gs.sort(key=lambda g: (-kestrel_score(g, min(ks[PLAN_GUESTS.index(g)], 3)), -bits_of(g)))
    out = []
    for g in gs:
        out += [f"{g}{i}" for i in range(1, ks[PLAN_GUESTS.index(g)] + 1)]
    return out


def race(queue: Sequence[str], order: Sequence[str], d0: float, X: Sequence[float], S: Sequence[float],
         A: Sequence[float], stalls: Sequence[float]) -> Dict:
    """queue＝米洛的回滾順序；order＝薩賓娜開檔順序；stalls＝拖延卡發動時刻（最多兩張有效；t∈[100,140] 無效）"""
    done = {}
    t = 10.0
    for i, rec in enumerate(queue):
        t += X[i] + (30.0 if i == 1 else 0.0)
        done[rec] = t
    valid = [ts for ts in sorted(stalls) if not (100.0 <= ts <= 140.0)][:2]
    s_used = [False] * len(valid)
    nxt = d0
    opens = []
    discovered = False
    first_disc = None
    for j, g in enumerate(order):
        changed = True
        while changed:
            changed = False
            for si, ts in enumerate(valid):
                if not s_used[si] and ts <= nxt:
                    s_used[si] = True
                    nxt += S[si]
                    changed = True
        open_t = nxt
        recs = [r for r in queue if r[0] == g]
        pending = [r for r in recs if done[r] > open_t]
        disc = g != "V" and len(pending) > 0
        if disc and not discovered:
            discovered = True
            first_disc = j + 1
        opens.append({"g": g, "t": open_t, "disc": disc})
        nxt = open_t + A[j]
    return {"done": done, "opens": opens, "discovered": discovered, "first_disc": first_disc}


def fixed_draws_6c() -> Dict[str, List[float]]:
    r = np.random.default_rng([SEED, 3])
    X = r.gamma(16, 3.75, 4)
    S = r.uniform(25, 45, 2)
    A = r.gamma(9, 120 / 9, 2)
    X5 = r.gamma(16, 3.75, 1)
    A2 = r.gamma(9, 120 / 9, 4)
    rnd = lambda v: [round(float(x), 1) for x in v]
    return {"X": rnd(list(X) + list(X5)), "S": rnd(S), "A120": rnd(list(A) + list(A2)),
            "X_raw": [float(x) for x in list(X) + list(X5)], "S_raw": [float(x) for x in S],
            "A_raw": [float(x) for x in list(A) + list(A2)]}


def scale_A(A120: Sequence[float], kroll_flagged: bool) -> List[float]:
    return [round(a, 1) if kroll_flagged else round(a * 0.75, 1) for a in A120]


def mc_6c(alloc_ks: Sequence[int], flagged: Sequence[str], d0: float, kroll: bool, queue_kind: str,
          cards: int, n: int = 200_000, seed: int = 20261122) -> float:
    rng = np.random.default_rng([seed, 3, 777])
    order = audit_order(flagged)
    q = records_of(flagged, alloc_ks) if queue_kind == "her" else default_queue(flagged, alloc_ks)
    nrec = len(q)
    theta = 120 / 9 if kroll else 10.0
    X = rng.gamma(16, 3.75, (n, max(nrec, 1)))
    S = rng.uniform(25, 45, (n, 2))
    A = rng.gamma(9, theta, (n, max(len(order), 1)))
    lock = np.zeros(max(nrec, 1))
    if nrec >= 2:
        lock[1] = 30.0
    done = 10.0 + np.cumsum(X + lock, axis=1)
    opens = d0 + S[:, :cards].sum(axis=1) if cards else np.full(n, d0)
    disc = np.zeros(n, dtype=bool)
    cur = opens.copy()
    for j, g in enumerate(order):
        if g != "V":
            idx = [i for i, rec in enumerate(q) if rec[0] == g]
            if idx:
                last = done[:, idx].max(axis=1)
                disc |= last > cur
        cur = cur + A[:, j]
    return float(1.0 - disc.mean())


# =============================================================================
# 6D 主硬碟（B12 定稿表）
# =============================================================================
DRIVE_DATA = {
    "B": {"raw": [1.8, 7.4, 9.9, 16.2, 22.7, 28.1], "cache": [4.0, 18.8],
          "call": [2.6, 5.9, 6.4, 11.8, 13.0, 15.4, 20.7, 21.5, 25.9, 27.7], "win": "22:08:00"},
    "C": {"raw": [2.4, 6.9, 11.3, 15.8, 21.0, 26.2], "cache": [4.5, 13.6, 19.1],
          "call": [1.1, 4.6, 9.1, 13.6, 17.9, 23.3, 28.3], "win": "22:08:40"},
    "E": {"raw": [3.1, 8.0, 12.2, 17.5, 24.4], "cache": [6.0, 10.3, 20.9, 27.0],
          "call": [5.1, 8.0, 10.1, 12.2, 14.3, 19.4, 23.0, 26.5, 29.0], "win": "22:09:20"},
    "F": {"raw": [0.9, 5.5, 12.8, 14.0, 19.6, 25.3], "cache": [8.2, 23.1],
          "call": [3.9, 10.6, 17.2, 22.0, 28.8], "win": "22:10:00"},
}
D_FLASH = [1.4, 11.4, 21.4]
TAU_GRID = [i / 20 for i in range(81)]  # 0.00–4.00 步長 0.05
TOL_UNITS = 6  # 0.3 秒 ＝ 6 個 0.05 秒單位


def units(x: float) -> int:
    return int(round(x * 20))


def match_count(calls: Sequence[float], queries: Sequence[float], tau: float) -> int:
    """一對一貪婪配對（依查詢時間先後，取未用過、誤差 ≤ 0.3 秒中最早的喊閃）"""
    cu = sorted(units(c) for c in calls)
    used = [False] * len(cu)
    tu = units(tau)
    m = 0
    for q in sorted(units(q) for q in queries):
        target = q + tu
        for i, c in enumerate(cu):
            if not used[i] and abs(c - target) <= TOL_UNITS:
                used[i] = True
                m += 1
                break
    return m


def ochiai(m: int, n_call: int, n_q: int) -> float:
    return m / math.sqrt(n_call * n_q) if n_call and n_q else 0.0


def drive_scan(drive: str, kind: str) -> Dict:
    d = DRIVE_DATA[drive]
    qs = d["raw"] if kind == "raw" else sorted(d["raw"] + d["cache"])
    curve = [match_count(d["call"], qs, t) for t in TAU_GRID]
    best = max(curve)
    taus = [t for t, m in zip(TAU_GRID, curve) if m == best]
    return {"curve": curve, "M": best, "n_call": len(d["call"]), "n_q": len(qs),
            "ochiai": ochiai(best, len(d["call"]), len(qs)), "tau_lo": min(taus), "tau_hi": max(taus)}


def perm_baseline(drive: str, kind: str, n: int = 3000) -> float:
    """隨機基準：查詢時間改成 [0, 30) 均勻（四捨五入到 0.1 秒），最高吻合度 ≥ 觀測值的機率（僅 Python）"""
    rng = np.random.default_rng([SEED, 6, CODE.get(drive, 9), 1 if kind == "raw" else 2])
    obs = drive_scan(drive, kind)["ochiai"]
    d = DRIVE_DATA[drive]
    nq = len(d["raw"]) if kind == "raw" else len(d["raw"]) + len(d["cache"])
    hits = 0
    for _ in range(n):
        qs = list(np.round(rng.uniform(0, 30, nq), 1))
        best = max(match_count(d["call"], qs, t) for t in TAU_GRID)
        if ochiai(best, len(d["call"]), nq) >= obs - 1e-12:
            hits += 1
    return hits / n


# =============================================================================
# 6E 另一把椅子
# =============================================================================
ROUND_ATTR = {
    1: {"1A": (1, 1, 1), "1B": (1, 0, 0), "1C": (0, 0, 0)},
    2: {"2A": (1, 1, 1), "2B": (0, 1, 0), "2C": (0, 0, 0)},
    3: {"3A": (0, 0, 0), "3B": (1, 1, 1), "3C": (1, 1, 0)},
}
ZONE_R1 = {"1A": "B", "1B": "D", "1C": "B"}
HABIT_REF = ((5, 6), (4, 5), (3, 4))
R_WIN = (0.10, 0.05, 0.15)
R_WIN_R4 = (0.05, 0.05, 0.15)
P_CATCH = 0.8
PRIOR_HABIT = 0.7
HABIT_ROWS = [
    ("ref", ((5, 6), (4, 5), (3, 4))),
    ("inland", ((1, 6), (4, 5), (3, 4))),
    ("public", ((5, 6), (1, 5), (3, 4))),
    ("upward", ((5, 6), (4, 5), (0, 4))),
    ("noise", ((3, 6), (2, 5), (2, 4))),
    ("anti", ((0, 6), (0, 5), (0, 4))),
]


def theta_of(habit) -> List[float]:
    return [(k + 1) / (n + 2) for k, n in habit]


def habit_score(theta: Sequence[float], attr: Sequence[int]) -> float:
    s = 1.0
    for t, x in zip(theta, attr):
        s *= t if x else (1 - t)
    return s


def round_rank(theta: Sequence[float], rnd: int) -> List[Tuple[str, float]]:
    """由高到低；同分：往水邊為 1 者先，再依字母"""
    items = [(o, habit_score(theta, a), a[0]) for o, a in ROUND_ATTR[rnd].items()]
    items.sort(key=lambda x: (-round(x[1], 12), -x[2], x[0]))
    return [(o, s) for o, s, _ in items]


def r1_posterior(theta: Sequence[float], intel: Optional[str] = "B") -> Dict[str, float]:
    top = round_rank(theta, 1)[0][0]
    prior = {o: (1 - PRIOR_HABIT) / 3 + (PRIOR_HABIT if o == top else 0.0) for o in ROUND_ATTR[1]}
    if intel is None:
        return prior
    lik = {o: 1.0 if ZONE_R1[o] == intel else 0.0 for o in ROUND_ATTR[1]}
    z = sum(prior[o] * lik[o] for o in prior)
    return {o: prior[o] * lik[o] / z for o in prior}


def r2_block(theta: Sequence[float], r1_choice: str) -> str:
    r1 = [o for o, _ in round_rank(theta, 1)]
    r2 = [o for o, _ in round_rank(theta, 2)]
    return r2[r1.index(r1_choice)]


def minimax(r: Sequence[float]) -> Dict[str, List[float] | float]:
    a = [P_CATCH - x for x in r]
    inv = [1 / x for x in a]
    s = sum(inv)
    p = [x / s for x in inv]
    v = 1 / s + sum(pi * ri for pi, ri in zip(p, r))
    q = [(v - ri) / ai for ri, ai in zip(r, a)]
    return {"a": a, "p_star": p, "v_star": v, "q_star": q}


def die_fail(weights: Sequence[int], r: Sequence[float]) -> List[float]:
    tot = sum(weights)
    p = [w / tot for w in weights]
    base = sum(pi * ri for pi, ri in zip(p, r))
    return [pi * (P_CATCH - ri) + base for pi, ri in zip(p, r)]


def die_guarantee(weights: Sequence[int], r: Sequence[float]) -> float:
    return max(die_fail(weights, r))


def best_die(r: Sequence[float], faces: int = 20) -> Tuple[Tuple[int, int, int], float]:
    best = None
    for a in range(faces + 1):
        for b in range(faces + 1 - a):
            w = (a, b, faces - a - b)
            g = die_guarantee(w, r)
            if best is None or g < best[1] - 1e-15:
                best = (w, g)
    return best


def expected_vs_q(weights: Sequence[int], r: Sequence[float], q: Sequence[float]) -> float:
    f = die_fail(weights, r)
    return sum(qi * fi for qi, fi in zip(q, f))


def fixed_draws_6e() -> Dict:
    r = np.random.default_rng([SEED, 8])
    u1 = float(r.random())
    u2 = float(r.random())
    die = int(r.integers(1, 21))
    u3 = float(r.random())
    # 勾「19、20 重擲」時：從 die 那一步起持續呼叫 integers 直到 ≤ 18，再取 u3
    r2 = np.random.default_rng([SEED, 8])
    r2.random()
    r2.random()
    die_rr = int(r2.integers(1, 21))
    while die_rr > 18:
        die_rr = int(r2.integers(1, 21))
    u3_rr = float(r2.random())
    v3 = float(np.random.default_rng([SEED, 8, 3]).random())
    return {"u1": u1, "u2": u2, "die": die, "u3": u3, "die_reroll": die_rr, "u3_reroll": u3_rr, "v3": v3}


def die_exit(die: int, weights: Sequence[int]) -> str:
    a, b, _ = weights
    return "3A" if die <= a else ("3B" if die <= a + b else "3C")


def her_r3_block(v3: float, q: Sequence[float]) -> str:
    return "3A" if v3 < q[0] else ("3B" if v3 < q[0] + q[1] else "3C")


def duel(habit=HABIT_REF, c1="1B", c2="2B", weights=(7, 6, 7), r4=False, timeout=False, reroll=False,
         vdb_flagged=False, listening=True) -> Dict:
    th = theta_of(habit)
    fx = fixed_draws_6e()
    q = minimax(R_WIN)["q_star"]
    rr = R_WIN_R4 if r4 else R_WIN
    b1 = round_rank(th, 1)[0][0]
    contact1 = c1 == b1 and fx["u1"] < P_CATCH
    b2 = r2_block(th, c1)
    contact2 = c2 == b2 and fx["u2"] < P_CATCH
    b3 = her_r3_block(fx["v3"], q)
    die = fx["die_reroll"] if reroll else fx["die"]
    u3 = fx["u3_reroll"] if reroll else fx["u3"]
    exit3 = "3B" if timeout else die_exit(die, weights)
    ri = {"3A": 0, "3B": 1, "3C": 2}[exit3]
    fail3 = (u3 < P_CATCH) if exit3 == b3 else (u3 < rr[ri])
    if not fail3:
        route = {"3A": "FRONT_DOOR", "3B": "SUPPLY_DOOR", "3C": "PILOT_LADDER"}[exit3]
    elif exit3 in ("3A", "3B") and not vdb_flagged:
        route = "VDB_LAUNCH"
    else:
        route = "SWIM"
    launch_side = "SUPPLY_DOOR" if b3 == "3C" else "PILOT_LADDER"
    return {"theta": th, "block1": b1, "contact1": contact1, "block2": b2, "contact2": contact2,
            "block3": b3, "die": None if timeout else die, "exit3": exit3, "fail3": fail3, "route": route,
            "launch_side": launch_side, "intel": ZONE_R1[b1] if listening else None,
            "p_fail_vs_block": die_fail(weights, rr)[{"3A": 0, "3B": 1, "3C": 2}[b3]],
            "p_fail_vs_q": expected_vs_q(weights, rr, q), "guarantee": die_guarantee(weights, rr)}


# =============================================================================
# 匯出
# =============================================================================
REF_ALLOC = (3, 1, 1, 0, 0, 0)  # 克3＋達1＋佩1
REF_SLOTS = ["D", "P", "K", "K", "K"]
V2_TABLE = [
    (3, 1, 1, 0, 0, 0), (0, 1, 1, 3, 0, 0), (0, 2, 2, 0, 0, 0), (0, 3, 2, 0, 0, 0), (0, 1, 1, 0, 0, 0),
    (4, 1, 0, 0, 0, 0), (3, 2, 0, 0, 0, 0), (3, 0, 2, 0, 0, 0), (3, 1, 0, 0, 1, 0), (0, 2, 2, 0, 1, 0),
    (0, 1, 1, 0, 1, 0), (0, 2, 0, 3, 0, 0), (0, 1, 1, 0, 0, 3), (2, 2, 1, 0, 0, 0), (5, 0, 0, 0, 0, 0),
    (3, 0, 0, 2, 0, 0),
]


def build() -> Tuple[Dict, List[Tuple[str, str, float]]]:
    rows: List[Tuple[str, str, float]] = []
    add = lambda sec, key, v: rows.append((sec, key, float(v)))

    # ---- 6A 分數表
    st = score_table()
    for g in FEATURES:
        for k in range(4):
            add("6A_score", f"{g}{k}", st[g][k])
            add("6A_logit", f"{g}{k}", kestrel_logit(g, k))
    needs = {g: need_for(g, THR_MAIN) for g in FEATURES}
    needs50 = {g: need_for(g, THR_LOW) for g in FEATURES}
    for g in FEATURES:
        add("6A_need80", g, -1 if needs[g] is None else needs[g])
        add("6A_need50", g, -1 if needs50[g] is None else needs50[g])
        add("6A_bits", g, bits_of(g))
    for n in (1, 2, 3, 4, 5):
        add("6A_cross_K", f"n{n}", pbinom_upper(3, n, P_OK))
        add("6A_cross_D", f"n{n}", pbinom_upper(1, n, P_OK))

    # ---- 6A 全部配置
    allocs = all_allocations()
    assert len(allocs) == 462
    plan_rows = []
    for a in allocs:
        ev = plan_eval(a)
        plan_rows.append({"key": alloc_key(a), "alloc": list(a), "label": alloc_label(a), **ev,
                          "wasted": wasted_tokens(a)})
    pareto_front(plan_rows)
    plan_map = {r["key"]: r for r in plan_rows}
    add("6A_plan", "n_alloc", len(plan_rows))
    add("6A_plan", "n_front", sum(r["front"] for r in plan_rows))
    for r in plan_rows:
        k = r["key"].replace(",", "")
        add("6A_crash", k, r["crash"])
        add("6A_expdmg", k, r["exp_dmg"])
        add("6A_rout", k, r["rout"])
        add("6A_near", k, r["near_miss"])
        add("6A_clean", k, r["exp_clean"])
        add("6A_front", k, 1 if r["front"] else 0)
    remedy = {}
    for a in V2_TABLE:
        kk = alloc_key(a)
        remedy[kk] = {u: remedy_crash(a, u) for u in ("none", "I2", "I3")}
        for u in ("none", "I2", "I3"):
            add("6A_remedy", f"{kk.replace(',', '')}_{u}", remedy[kk][u])

    # ---- 6A FIXED
    u_tab = {g: [u_import(g, n) for n in range(1, 6)] for g in PLAN_GUESTS}
    u_retry = {g: [u_import(g, n, 1) for n in range(1, 6)] for g in PLAN_GUESTS}
    for g in PLAN_GUESTS:
        for n in range(1, 6):
            add("rng_6A", f"u_{g}{n}", u_tab[g][n - 1])
            add("rng_6A", f"r_{g}{n}", u_retry[g][n - 1])
    ref_run = import_run(REF_ALLOC, REF_SLOTS)
    alt_run = import_run(REF_ALLOC, ["K", "K", "K", "D", "P"])
    assert ref_run["k"] == alt_run["k"]

    # ---- 6B
    ref_demo = demo_run(REF_ALLOC, ref_run["k"], i1=True)
    over_demo = demo_run(REF_ALLOC, ref_run["k"], i1=True, remedies=["I2"])
    for k, v in (("D", ref_demo["D"]), ("m", ref_demo["m"]), ("D_base", ref_demo["D_base"])):
        add("6B_ref", k, v)
    for row in ref_demo["scan"]:
        add("6B_scan", row["g"], row["score"])
    add("6B_over", "D", over_demo["D"])
    add("6B_over", "m", over_demo["m"])
    add("6B_over", "u_retry_P1", u_import("P", 1, 1))

    # ---- 6C
    fx6c = fixed_draws_6c()
    for i, v in enumerate(fx6c["X"]):
        add("rng_6C", f"X{i + 1}", v)
    for i, v in enumerate(fx6c["S"]):
        add("rng_6C", f"S{i + 1}", v)
    for i, v in enumerate(fx6c["A120"]):
        add("rng_6C", f"A{i + 1}", v)
    fl = ref_demo["flagged"]
    order = audit_order(fl)
    d0 = d0_of(ref_demo["m"], ref_demo["rout"], "R" in fl, False)
    A = scale_A(fx6c["A120"], "K" in fl)
    q_her = records_of(fl, ref_demo["k"])
    q_score = default_queue(fl, ref_demo["k"])
    rc_two = race(q_her, order, d0, fx6c["X"], fx6c["S"], A, [30.0, 150.0])
    rc_one = race(q_her, order, d0, fx6c["X"], fx6c["S"], A, [30.0])
    rc_score = race(q_score, order, d0, fx6c["X"], fx6c["S"], A, [30.0, 150.0])
    add("6C_ref", "d0", d0)
    for rec, t in rc_two["done"].items():
        add("6C_ref", f"done_{rec}", t)
    for o in rc_two["opens"]:
        add("6C_ref", f"open_{o['g']}", o["t"])
    add("6C_ref", "discovered", rc_two["discovered"])
    add("6C_one", "open_K", rc_one["opens"][0]["t"])
    add("6C_one", "discovered", rc_one["discovered"])
    add("6C_score", "done_K3", rc_score["done"]["K3"])
    add("6C_score", "discovered", rc_score["discovered"])
    add("6C_d0", "ref", d0)
    add("6C_d0", "D2P2", d0_of(2, False, False, False))
    add("6C_d0", "K3D1P1_all", d0_of(3, True, False, False))
    add("6C_d0", "K3D1P1_all_I2", d0_of(3, True, False, True))
    add("6C_d0", "roche", d0_of(3, True, True, False))
    var_T = 3 * 16 * 3.75 ** 2
    var_O = 2 * 20 ** 2 / 12
    mean_T = 10 + 30 + 3 * 60
    mean_O = 180 + 2 * 35
    p_norm = pnorm((mean_O - mean_T) / math.sqrt(var_T + var_O))
    add("6C_norm", "var_T", var_T)
    add("6C_norm", "var_O", var_O)
    add("6C_norm", "p_safe_k", p_norm)
    mc = {
        "two_cards": mc_6c(ref_demo["k"], fl, d0, True, "her", 2),
        "one_card": mc_6c(ref_demo["k"], fl, d0, True, "her", 1),
        "no_card": mc_6c(ref_demo["k"], fl, d0, True, "her", 0),
        "by_score": mc_6c(ref_demo["k"], fl, d0, True, "score", 2),
        "over_remedy": mc_6c(over_demo["k"], over_demo["flagged"], d0_of(over_demo["m"], over_demo["rout"], False, True),
                             True, "her", 2),
    }

    # ---- 6D
    drives = {}
    for dv in DRIVE_DATA:
        drives[dv] = {kind: drive_scan(dv, kind) for kind in ("raw", "all")}
        for kind in ("raw", "all"):
            sc = drives[dv][kind]
            add("6D", f"{dv}_{kind}_M", sc["M"])
            add("6D", f"{dv}_{kind}_ochiai", sc["ochiai"])
            add("6D", f"{dv}_{kind}_tau_lo", sc["tau_lo"])
            add("6D", f"{dv}_{kind}_tau_hi", sc["tau_hi"])
            for t, m in zip(TAU_GRID, sc["curve"]):
                add("6D_curve", f"{dv}_{kind}_{int(round(t * 100)):03d}", m)
    add("6D", "C_raw_at_220", match_count(DRIVE_DATA["C"]["call"], DRIVE_DATA["C"]["raw"], 2.2))
    add("6D", "E_all_at_200", match_count(DRIVE_DATA["E"]["call"], sorted(DRIVE_DATA["E"]["raw"] + DRIVE_DATA["E"]["cache"]), 2.0))
    perm = {"F_raw": perm_baseline("F", "raw", 3000), "C_raw": perm_baseline("C", "raw", 1000)}

    # ---- 6E
    habit_map = []
    for name, hb in HABIT_ROWS:
        th = theta_of(hb)
        entry = {"name": name, "habit": [list(x) for x in hb], "theta": th,
                 "rank": {str(rnd): [[o, s] for o, s in round_rank(th, rnd)] for rnd in (1, 2, 3)}}
        habit_map.append(entry)
        for i, t in enumerate(th):
            add("6E_theta", f"{name}_{i + 1}", t)
        for rnd in (1, 2, 3):
            for pos, (o, s) in enumerate(round_rank(th, rnd)):
                add("6E_rank", f"{name}_r{rnd}_{pos + 1}_{o}", s)
    th_ref = theta_of(HABIT_REF)
    post = r1_posterior(th_ref, "B")
    for o, v in post.items():
        add("6E_post", o, v)
        add("6E_intercept1", o, v * P_CATCH)
    prior = r1_posterior(th_ref, None)
    for o, v in prior.items():
        add("6E_prior", o, v)
    mm = minimax(R_WIN)
    mm4 = minimax(R_WIN_R4)
    for tag, m_ in (("noR4", mm), ("R4", mm4)):
        for i, x in enumerate(m_["p_star"]):
            add("6E_minimax", f"{tag}_p{i + 1}", x)
        for i, x in enumerate(m_["q_star"]):
            add("6E_minimax", f"{tag}_q{i + 1}", x)
        add("6E_minimax", f"{tag}_v", m_["v_star"])
    bd = best_die(R_WIN)
    bd4 = best_die(R_WIN_R4)
    add("6E_die", "best_noR4_w", bd[0][0] * 10000 + bd[0][1] * 100 + bd[0][2])
    add("6E_die", "best_noR4_g", bd[1])
    add("6E_die", "best_R4_w", bd4[0][0] * 10000 + bd4[0][1] * 100 + bd4[0][2])
    add("6E_die", "best_R4_g", bd4[1])
    for w in [(7, 6, 7), (6, 6, 6), (6, 6, 7), (7, 7, 6), (20, 0, 0), (0, 20, 0), (0, 0, 20)]:
        tag = "".join(f"{x:02d}" for x in w)
        add("6E_die", f"g_{tag}", die_guarantee(w, R_WIN))
        add("6E_die", f"q_{tag}", expected_vs_q(w, R_WIN, mm["q_star"]))
        for b, f in zip(("A", "B", "C"), die_fail(w, R_WIN)):
            add("6E_die", f"f_{tag}_{b}", f)
    add("6E_die", "g_r0_777", die_guarantee((7, 7, 6), (0, 0, 0)))
    add("6E_die", "g_r0_666", die_guarantee((6, 6, 6), (0, 0, 0)))
    add("6E_die", "v_r0", minimax((0.0, 0.0, 0.0))["v_star"])
    fx6e = fixed_draws_6e()
    for k in ("u1", "u2", "die", "u3", "v3"):
        add("rng_6E", k, fx6e[k])
    ref_duel = duel()
    add("6E_ref", "contact2", ref_duel["contact2"])
    add("6E_ref", "p_fail_vs_block", ref_duel["p_fail_vs_block"])
    add("6E_ref", "p_fail_vs_q", ref_duel["p_fail_vs_q"])
    add("6E_ref", "guarantee", ref_duel["guarantee"])

    truth = {
        "meta": {"version": "1.0", "seed": SEED, "model": "sp6_model.py",
                 "note": "6A–6E 精確值由 verify_sp6.R 交叉比對（max_abs_diff < 1e-12）；mc 欄位為 Python 蒙地卡羅（20 萬次）"},
        "guests": {g: {"zh": GUEST_ZH[g], "features": list(FEATURES[g]), "scores": st[g],
                       "need80": needs[g], "need50": needs50[g], "w": WEIGHT.get(g), "bits": bits_of(g),
                       "code": CODE.get(g)} for g in FEATURES},
        "plan_guests": PLAN_GUESTS,
        "scan_order": SCAN_ORDER,
        "plans": {r["key"]: {"crash": r["crash"], "exp_dmg": r["exp_dmg"], "rout": r["rout"],
                             "near_miss": r["near_miss"], "exp_clean": r["exp_clean"], "front": r["front"],
                             "wasted": r["wasted"], "label": r["label"]} for r in plan_rows},
        "front": [r["key"] for r in plan_rows if r["front"]],
        "remedy": remedy,
        "fixed_6a": {"u": u_tab, "u_retry": u_retry, "ref_slots": REF_SLOTS, "ref_lines": ref_run["lines"],
                     "ref_k": ref_run["k"]},
        "ref_6b": {k: ref_demo[k] for k in ("D", "m", "D_base", "tier", "flagged", "scan")},
        "over_6b": {k: over_demo[k] for k in ("D", "m", "tier", "flagged", "retried", "k")},
        "fixed_6c": {"X": fx6c["X"], "S": fx6c["S"], "A120": fx6c["A120"]},
        "ref_6c": {"d0": d0, "order": order, "queue_her": q_her, "queue_score": q_score, "A": A,
                   "done": rc_two["done"], "opens": rc_two["opens"], "discovered": rc_two["discovered"],
                   "one_card_open": rc_one["opens"][0]["t"], "by_score_done_K3": rc_score["done"]["K3"]},
        "norm_6c": {"mean_T": mean_T, "var_T": var_T, "mean_O": mean_O, "var_O": var_O, "p_safe_k": p_norm},
        "mc_6c": mc,
        "drives": {dv: {"win": DRIVE_DATA[dv]["win"], "raw": DRIVE_DATA[dv]["raw"], "cache": DRIVE_DATA[dv]["cache"],
                        "call": DRIVE_DATA[dv]["call"],
                        "scan": {kind: drives[dv][kind] for kind in ("raw", "all")}} for dv in DRIVE_DATA},
        "d_flash": D_FLASH,
        "perm_6d": perm,
        "habit_map": habit_map,
        "r1": {"prior": prior, "post_B": post, "zone": ZONE_R1},
        "round_attr": {str(k): {o: list(a) for o, a in v.items()} for k, v in ROUND_ATTR.items()},
        "minimax": {"noR4": mm, "R4": mm4, "r": list(R_WIN), "r_R4": list(R_WIN_R4)},
        "best_die": {"noR4": {"w": list(bd[0]), "g": bd[1]}, "R4": {"w": list(bd4[0]), "g": bd4[1]}},
        "fixed_6e": fx6e,
        "ref_6e": ref_duel,
    }
    return truth, rows


def main() -> None:
    truth, rows = build()
    TRUTH_PATH.parent.mkdir(parents=True, exist_ok=True)
    with TRUTH_PATH.open("w", encoding="utf-8", newline="\n") as f:
        json.dump(truth, f, ensure_ascii=False, indent=1)
        f.write("\n")
    with CHECK_PATH.open("w", encoding="utf-8", newline="\n") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["section", "key", "py_value"])
        for sec, key, v in rows:
            w.writerow([sec, key, repr(v)])
    print(f"sp6_truth.json → {TRUTH_PATH}")
    print(f"sp6_py_check.csv → {CHECK_PATH}（{len(rows)} 列）")
    print(f"front = {[truth['plans'][k]['label'] for k in truth['front']]}")
    print(f"mc_6c = {truth['mc_6c']}")
    print(f"perm_6d = {truth['perm_6d']}")


if __name__ == "__main__":
    main()
