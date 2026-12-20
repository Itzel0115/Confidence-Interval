"""SP3《潮線賭桌》／CH3《潮線》精確統計模型（Python 真理層）。

- 主賭廳固定牌盒（seed 22773，公平）：不放回條件機率、期望值、Kelly 比例 f*（二次方程封閉解）、
  §2.0 注碼分級、蒙太奇手「艾達的常規」與可操作手分支，參考局 H21 籌碼 22,930。
- 藍廳固定牌盒（seed 116281）：努兒看牌頂兩張、只要其中一張讓奧斯卡贏就發那一張；
  動態 Poisson-binomial 尾機率（R8 0.018793、R12 0.003718）、F7 信念更新的努兒模型勝率 q_i
  與累積概似比 24.797902、范德堡懷疑值 72。
- table_audit：子午線號近五晚 12 場牌局的預期／實際勝場，OLS 係數 1.7893 / 0.8117，
  第 12 筆「藍廳(今晚・努兒)」殘差 +3.9314、標準化殘差 +2.818、rstandard +3.074。
- binom.test／chisq.test 參考數值（與 R 4.3.1 交叉驗證，最大誤差 < 1e-12）。

狀態（2026-12-14，第二輪第一批之後；本檔計算未改）：
- 現役：兩副固定牌盒、條件機率、結算規則、注碼分級、Kelly 封閉解、藍廳參考局與懷疑值。
- 歷史：R1 固定題、R3 binom.test、R4 chisq.test、R5 table_audit 迴歸殘差、R6 累積概似比、
  Poisson-binomial 尾機率與努兒模型 q_i。這些題目已移出遊戲主線；sp3_truth.json 的
  r_tasks.r3 到 r6 與 table_audit 留作紀錄，遊戲不再出題。
- 不在本檔：第三章現役的「我的程式」與藍廳逐手紀錄（數字隨玩家牌局而變）。

只用標準庫（fractions / math / csv / json）。執行本檔即產出：
  BUILD/game/public/data/sp3_truth.json、BUILD/stats_py/sp3_py_check.csv、
  BUILD/stats_r/table_audit.csv、BUILD/stats_r/blue12_ref.csv
"""
from __future__ import annotations

import csv
import json
import math
from fractions import Fraction as F
from pathlib import Path
from typing import Callable, Dict, List, Optional, Sequence, Tuple

SUITS = ("錨", "鷗", "鐘", "鑰")
SEED_MAIN = 22773
SEED_BLUE = 116281
MAIN_DECK_TXT = "鷗2、鷗4、鷗1、鑰1、鐘7、鑰3、鐘4、鷗5、鷗7、鐘5、鑰4、錨3、錨6、錨8、錨7、鑰8、錨2、鐘3、鑰2、鷗3、錨4、鐘8、鑰9、鑰5、錨9、鐘6、鷗6、鷗8、錨5、錨1、鐘2、鑰7、鷗9、鐘9、鐘1、鑰6"
BLUE_DECK_TXT = "鐘5、鑰3、鷗5、鐘7、錨1、鑰4、錨6、鷗3、鷗1、鷗7、錨9、鑰6、錨7、鐘6、鐘3、鐘9、錨5、錨2、鷗2、錨3、鷗9、錨4、鐘2、錨8、鑰7、鷗6、鷗4、鐘8、鐘4、鐘1、鑰1、鷗8、鑰5、鑰9、鑰2、鑰8"

Card = Tuple[int, str]


def parse_deck(txt: str) -> List[Card]:
    return [(int(c[1:]), c[0]) for c in txt.split("、")]


MAIN_DECK: List[Card] = parse_deck(MAIN_DECK_TXT)
BLUE_DECK: List[Card] = parse_deck(BLUE_DECK_TXT)

START_BANK = 5000
TARGET = 20000
MIN_BET = 100
TABLE_MAX = 5000
MAX_HANDS = 24
PLAYABLE = (3, 4, 8, 11, 13, 14, 15, 18, 20, 21, 22)
TIER_RATIO = {"small": F(5, 100), "mid": F(15, 100), "big": F(30, 100)}
TIER_ZH = {"min": "最低注", "small": "小", "mid": "中", "big": "大"}
KIND_ZH = {"UP": "漲", "DOWN": "退", "TIE": "平潮"}
HAND_CLOCK = ["21:22", "21:25", "21:29", "21:32", "21:35", "21:38", "21:42", "21:45", "21:48", "21:51", "21:55", "21:58",
              "22:01", "22:05", "22:08", "22:11", "22:14", "22:18", "22:21", "22:25", "22:29", "22:32", "22:35", "22:38"]
BLUE_STAKES = [1000] * 4 + [2000] * 4 + [3000] * 4
BLUE_CLOCK = ["22:52", "22:59", "23:06", "23:13", "23:20", "23:27", "23:34", "23:41", "23:53", "00:00", "00:07", "00:14"]


# ----------------------------------------------------------------------------- 主賭廳公式 F1–F5
def probs(t: int, counts: Sequence[int]) -> Tuple[F, F, F]:
    """F1：潮 t、剩餘計數 counts[0..8]（點數 1–9）下，漲／退／平的條件機率。"""
    n = sum(counts)
    up = sum(counts[r - 1] for r in range(t + 1, 10))
    dn = sum(counts[r - 1] for r in range(1, t))
    return F(up, n), F(dn, n), F(counts[t - 1], n)


def mult(kind: str, t: int) -> F:
    """漲／退賠率：比潮小的張數 : 比潮大的張數（新牌）。"""
    if kind == "UP":
        return F(t - 1, 9 - t)
    if kind == "DOWN":
        return F(9 - t, t - 1)
    return F(10)


def evs(t: int, counts: Sequence[int]) -> Dict[str, F]:
    """F2／F3：每 1 單位注的期望值。"""
    pu, pd, pt = probs(t, counts)
    return {
        "UP": pu * mult("UP", t) - pd - F(1, 2) * pt,
        "DOWN": pd * mult("DOWN", t) - pu - F(1, 2) * pt,
        "TIE": 11 * pt - 1,
    }


def kelly(kind: str, t: int, counts: Sequence[int]) -> float:
    """F4：Kelly 比例 f*。

    平潮：(11 P平 − 1)/10。漲／退：g(f) = p_win ln(1+fm) + p_tie ln(1−f/2) + p_lose ln(1−f) 的極大點；
    g'(f) = 0 乘開為二次方程 q2 f² + q1 f + q0 = 0（q0 = EV），取 (0, 1) 內唯一根（與三分搜尋 80 次一致到 1e-12）。
    """
    pu, pd, pt = probs(t, counts)
    if kind == "TIE":
        v = (11 * pt - 1) / 10
        return float(v) if v > 0 else 0.0
    pw, pl = (pu, pd) if kind == "UP" else (pd, pu)
    m = mult(kind, t)
    A, B, C = pw * m, pt / 2, pl
    q0 = A - B - C
    if q0 <= 0:
        return 0.0
    q1 = -F(3, 2) * A - B * (m - 1) - C * (m - F(1, 2))
    q2 = F(1, 2) * A + B * m + C * m / 2
    if B == 0 and C == 0:
        return 1.0
    disc = float(q1 * q1 - 4 * q2 * q0)
    return float(2 * q0) / (float(-q1) + math.sqrt(disc))


def kelly_ternary(kind: str, t: int, counts: Sequence[int], iters: int = 80) -> float:
    """V2 原規格的三分搜尋（只用於單元測試對照封閉解）。"""
    pu, pd, pt = probs(t, counts)
    if kind == "TIE":
        return kelly(kind, t, counts)
    if evs(t, counts)[kind] <= 0:
        return 0.0
    pw, pl = (float(pu), float(pd)) if kind == "UP" else (float(pd), float(pu))
    m = float(mult(kind, t))
    ptf = float(pt)

    def g(f: float) -> float:
        return pw * math.log1p(f * m) + ptf * math.log1p(-f / 2) + (pl * math.log1p(-f) if pl > 0 else 0.0)

    lo, hi = 0.0, 1.0 - 1e-12
    for _ in range(iters):
        a = lo + (hi - lo) / 3
        b = hi - (hi - lo) / 3
        if g(a) < g(b):
            lo = a
        else:
            hi = b
    return (lo + hi) / 2


def tier_of(f: float) -> str:
    if f <= 0:
        return "min"
    if f < 0.10:
        return "small"
    if f < 0.30:
        return "mid"
    return "big"


def bet_amount(tier: str, bank: int) -> int:
    """級距 → 金額：floor(比例 × 籌碼, 100)，最少 100，不超過桌上限 5,000 與手上籌碼。"""
    if tier == "min":
        amt = MIN_BET
    else:
        amt = (F(bank) * TIER_RATIO[tier]).__floor__() // 100 * 100
        amt = max(MIN_BET, amt)
    return int(min(amt, TABLE_MAX, bank))


def recommend(t: int, counts: Sequence[int], bank: int) -> Dict[str, object]:
    """F5 最佳注：方向取 f* 最大的一注；f* 全 ≤ 0 時最低注 100 押期望值較不負的漲／退（同值押退）。"""
    fs = {k: kelly(k, t, counts) for k in ("UP", "DOWN", "TIE")}
    best = max(fs, key=lambda k: (fs[k], {"UP": 2, "DOWN": 1, "TIE": 0}[k]))
    if fs[best] <= 0:
        ev = evs(t, counts)
        kind = "UP" if ev["UP"] > ev["DOWN"] else "DOWN"
        return {"kind": kind, "tier": "min", "amount": bet_amount("min", bank), "fstar": 0.0, "fs": fs}
    tier = tier_of(fs[best])
    return {"kind": best, "tier": tier, "amount": bet_amount(tier, bank), "fstar": fs[best], "fs": fs}


def settle(kind: str, t: int, card: int, stake: int) -> int:
    """結算：漲退贏 → floor(注 × 賠率, 10)；遇平潮輸一半；平潮注開平 → 注 × 10。"""
    if kind == "TIE":
        return stake * 10 if card == t else -stake
    if card == t:
        return -stake // 2
    won = card > t if kind == "UP" else card < t
    if won:
        return int((F(stake) * mult(kind, t)).__floor__() // 10 * 10)
    return -stake


def stake_tiers(bank: int) -> List[int]:
    """桌上押得下去的幾檔注額：四疊籌碼（最低、小、中、大）的金額，去掉重複、由小到大（core.ts 的 stakeTiers）。"""
    return sorted({bet_amount(tr, bank) for tr in ("min", "small", "mid", "big")})


def hands_left(hand: int) -> int:
    """連這一手在內，到第 24 手還有幾手（第 11 手是 14）。"""
    return max(1, 25 - hand)


def staking(t: int, counts: Sequence[int], bank: int, stakes: Sequence[int], n_left: int) -> Dict[str, object]:
    """「我的程式」第三段：每一檔注額押很多手以後，籌碼平均每手變成原來的幾倍，以及照這樣押到最後一手變成幾倍。

    押漲：押中 1 + win_pay / bank、平潮 1 - (stake / 2) / bank、沒中 1 - stake / bank，各取機率次方再相乘（幾何平均）。
    押退同一套；押平潮：押中 1 + 10 * stake / bank、沒中 1 - stake / bank。不用 log()。
    平均淨利是每一檔押一次的期望淨利（元），押漲與押平潮各一列。
    """
    pu, pd, pt = probs(t, counts)
    out: Dict[str, List[object]] = {k: [] for k in ("up_net", "tie_net", "up_times", "down_times", "tie_times", "up_final", "down_final", "tie_final")}
    for s in stakes:
        win = settle("UP", t, 9, s)
        dwin = settle("DOWN", t, 1, s)
        half = F(s, 2)
        out["up_net"].append(pu * win - pt * half - pd * s)
        out["tie_net"].append(pt * 10 * s - (1 - pt) * s)
        up = (1 + win / bank) ** float(pu) * (1 - float(half) / bank) ** float(pt) * (1 - s / bank) ** float(pd)
        dn = (1 + dwin / bank) ** float(pd) * (1 - float(half) / bank) ** float(pt) * (1 - s / bank) ** float(pu)
        ti = (1 + 10 * s / bank) ** float(pt) * (1 - s / bank) ** float(1 - pt)
        out["up_times"].append(up)
        out["down_times"].append(dn)
        out["tie_times"].append(ti)
        out["up_final"].append(up ** n_left)
        out["down_final"].append(dn ** n_left)
        out["tie_final"].append(ti ** n_left)
    ups = out["up_times"]
    best = list(stakes)[max(range(len(ups)), key=lambda i: ups[i])]  # type: ignore[arg-type]
    return {**out, "stakes": list(stakes), "best": best}


def h11_staking() -> Dict[str, object]:
    """參考局第 11 手（潮 6、籌碼 4,720、剩 14 手）的第三段數字：實作單第 8 節的參考表。"""
    hs = run_main()["hands"]  # type: ignore[index]
    h = hs[10]
    bank = hs[9]["bank"]
    return {"bank": bank, "tide": h["tide"], "counts": h["counts"], **staking(h["tide"], h["counts"], bank, stake_tiers(bank), hands_left(11))}


def outcome(t: int, card: int) -> str:
    return "UP" if card > t else "DOWN" if card < t else "TIE"


# ----------------------------------------------------------------------------- 主賭廳流程（§3.4，Phase H）
Bet = Tuple[str, int]


def run_main(overrides: Optional[Dict[int, Bet]] = None, policy: Optional[Callable[[int, int, List[int], int], Optional[Bet]]] = None) -> Dict[str, object]:
    """以固定牌盒重演主賭廳。

    overrides：{手數: (方向, 金額)} 指定可操作手的下注；policy(hand, tide, counts, bank) 可回傳下注（None＝照最佳注）。
    蒙太奇手一律照最佳注（H1–H2 例外：奧斯卡自付座位費漲 100）。金額夾在 [100, min(5000, 籌碼)]。
    """
    deck = list(MAIN_DECK)
    counts = [4] * 9
    tide = deck.pop(0)
    counts[tide[0] - 1] -= 1
    hand = 0
    bank = START_BANK
    hands: List[Dict[str, object]] = []
    events: List[Dict[str, object]] = []
    seq = 1
    reached: Optional[int] = None
    while hand < MAX_HANDS and bank >= MIN_BET and bank < TARGET:
        t = tide[0]
        if t in (1, 9):
            tide = deck.pop(0)
            counts[tide[0] - 1] -= 1
            seq += 1
            events.append({"type": "dead", "after_hand": hand, "dead_tide": t, "card": tide[0], "suit": tide[1]})
            continue
        hand += 1
        before = list(counts)
        pu, pd, pt = probs(t, counts)
        ev = evs(t, counts)
        rec = recommend(t, counts, bank)
        mode = "PLAYABLE" if hand in PLAYABLE else "MONTAGE"
        if hand <= 2:
            bet: Bet = ("UP", 100)
        elif mode == "PLAYABLE" and overrides and hand in overrides:
            bet = overrides[hand]
        elif mode == "PLAYABLE" and policy is not None and policy(hand, t, before, bank) is not None:
            bet = policy(hand, t, before, bank)  # type: ignore[assignment]
        else:
            bet = (str(rec["kind"]), int(rec["amount"]))  # type: ignore[arg-type]
        kind, amt = bet[0], int(max(MIN_BET, min(bet[1], TABLE_MAX, bank)))
        card = deck.pop(0)
        seq += 1
        net = settle(kind, t, card[0], amt)
        bank += net
        counts[card[0] - 1] -= 1
        win = (card[0] == t) if kind == "TIE" else (outcome(t, card[0]) == kind)
        p_win = {"UP": pu, "DOWN": pd, "TIE": pt}[kind]
        row = {
            "hand": hand, "clock": HAND_CLOCK[hand - 1], "mode": mode, "tide": t, "remain_n": sum(before), "counts": before,
            "p_up": pu, "p_down": pd, "p_tie": pt, "ev_up": ev["UP"], "ev_down": ev["DOWN"], "ev_tie": ev["TIE"],
            "f_up": rec["fs"]["UP"], "f_down": rec["fs"]["DOWN"], "f_tie": rec["fs"]["TIE"],  # type: ignore[index]
            "rec_kind": rec["kind"], "rec_tier": rec["tier"], "rec_amount": rec["amount"], "kelly_best": rec["fstar"],
            "bet_kind": kind, "bet_amt": amt, "card": card[0], "suit": card[1], "outcome": outcome(t, card[0]),
            "win": bool(win), "p_win": p_win, "net": net, "bank": bank,
        }
        hands.append(row)
        events.append({"type": "hand", "hand": hand})
        tide = card
        if bank >= TARGET and reached is None:
            reached = hand
    end = "REACHED" if bank >= TARGET else "BUST" if bank < MIN_BET else "TIMEOUT"
    return {"hands": hands, "events": events, "final": bank, "reached_hand": reached, "end": end, "cards_used": seq}


# ----------------------------------------------------------------------------- 藍廳（努兒）流程與 F6／F7
def susp_inc(p: F) -> int:
    """X5 懷疑值增量（區間左閉右開，以精確分數比較）。"""
    if p >= F(55, 100):
        return -4
    if p >= F(40, 100):
        return 0
    if p >= F(30, 100):
        return 6
    if p >= F(20, 100):
        return 12
    return 25


def susp_flag(s: int) -> int:
    return 0 if s < 25 else 1 if s < 50 else 2 if s < 80 else 3


def in_side(call: str, t: int, x: int) -> bool:
    return x > t if call == "UP" else x < t


CallPolicy = Callable[[int, int, List[int]], str]


def weak_call(_r: int, t: int, counts: List[int]) -> str:
    """參考局：喊勝率較低（或相等）的一邊；相等時喊退。"""
    up = sum(counts[r - 1] for r in range(t + 1, 10))
    dn = sum(counts[r - 1] for r in range(1, t))
    return "UP" if up < dn else "DOWN"


def strong_call(_r: int, t: int, counts: List[int]) -> str:
    up = sum(counts[r - 1] for r in range(t + 1, 10))
    dn = sum(counts[r - 1] for r in range(1, t))
    return "UP" if up >= dn else "DOWN"


def _norm(d: Dict[int, F]) -> Dict[int, F]:
    s = sum(d.values())
    return {k: v / s for k, v in d.items() if v != 0} if s else {}


def _free(counts: Sequence[int]) -> Dict[int, F]:
    n = sum(counts)
    return {r: F(counts[r - 1], n) for r in range(1, 10) if counts[r - 1] > 0}


def run_blue(policy: CallPolicy = weak_call, calls: Optional[Sequence[str]] = None, deck_cards: Optional[List[Card]] = None) -> Dict[str, object]:
    """藍廳 12 回合：努兒看牌頂兩張；同時以 F7 信念 b 精確計算玩家可見資料下的努兒模型勝率 q_i。"""
    deck = list(deck_cards or BLUE_DECK)
    counts = [4] * 9
    tide = deck.pop(0)
    counts[tide[0] - 1] -= 1
    belief = _free(counts)
    r = 0
    cum = 0
    susp = 0
    rounds: List[Dict[str, object]] = []
    deads: List[Dict[str, object]] = []
    lr = F(1)
    while r < 12:
        t = tide[0]
        if t in (1, 9):
            tide = deck.pop(0)
            counts[tide[0] - 1] -= 1
            belief = _free(counts)
            deads.append({"after_round": r, "dead_tide": t, "card": tide[0], "suit": tide[1]})
            continue
        r += 1
        before = list(counts)
        call = calls[r - 1] if calls is not None else policy(r, t, before)
        n = sum(before)
        w = sum(before[x - 1] for x in range(1, 10) if in_side(call, t, x))
        other = sum(before[x - 1] for x in range(1, 10) if in_side("DOWN" if call == "UP" else "UP", t, x))
        p_call = F(w, n)
        # F7：q = Σ_x b(x)·[1{x∈W} + 1{x∉W}·w/(N−1)]
        q = sum((bx if in_side(call, t, x) else bx * F(w, n - 1)) for x, bx in belief.items())
        T1, T2 = deck[0], deck[1]
        if in_side(call, t, T1[0]):
            pos = 1
        elif in_side(call, t, T2[0]):
            pos = 2
        else:
            pos = 1
        card = deck.pop(pos - 1)
        d = card[0]
        win = in_side(call, t, d)
        stake = BLUE_STAKES[r - 1]
        cum += stake if win else -stake
        inc = susp_inc(p_call)
        susp = max(0, min(100, susp + inc))
        lr *= (q / p_call) if win else ((1 - q) / (1 - p_call))
        # 觀察到 d 之後更新信念（甲／乙／丙三條路徑）
        c2 = list(before)
        c2[d - 1] -= 1
        n2 = n - 1
        if win:
            wa = belief.get(d, F(0))
            dist_a = {y: F(c2[y - 1], n2) for y in range(1, 10) if c2[y - 1] > 0}
            notw = {x: bx for x, bx in belief.items() if not in_side(call, t, x)}
            wb = sum(notw.values()) * F(before[d - 1], n - 1)
            dist_b = _norm(notw)
            mix: Dict[int, F] = {}
            for y, v in dist_a.items():
                mix[y] = mix.get(y, F(0)) + wa * v
            for y, v in dist_b.items():
                mix[y] = mix.get(y, F(0)) + wb * v
            belief = _norm(mix)
        else:
            belief = _norm({y: F(c2[y - 1]) for y in range(1, 10) if c2[y - 1] > 0 and not in_side(call, t, y)})
            if not belief:
                belief = _free(c2)
        counts = c2
        rounds.append({
            "round": r, "clock": BLUE_CLOCK[r - 1], "stake": stake, "tide": t, "remain_n": n, "counts": before, "call": call,
            "w": w, "other": other, "p_call": p_call, "intent": "LOSE" if w <= other else "WIN",
            "T1": T1[0], "T2": T2[0], "deal_pos": pos, "card": d, "suit": card[1], "outcome": outcome(t, d), "win": win,
            "net": stake if win else -stake, "cum": cum, "inc": inc, "susp": susp, "q_noor": q, "cum_lr": lr,
        })
        tide = card
    return {"rounds": rounds, "deads": deads, "net": cum, "susp": susp, "flag": susp_flag(susp), "lr": lr,
            "wins": sum(1 for x in rounds if x["win"]), "seconds": sum(1 for x in rounds if x["deal_pos"] == 2)}


def pb_dist(ps: Sequence[F]) -> List[F]:
    """F6：Poisson-binomial 精確分布（逐次卷積）。"""
    dist = [F(1)]
    for p in ps:
        nxt = [F(0)] * (len(dist) + 1)
        for k, v in enumerate(dist):
            nxt[k] += v * (1 - p)
            nxt[k + 1] += v * p
        dist = nxt
    return dist


def pb_tail(ps: Sequence[F], w: int) -> F:
    return sum(pb_dist(ps)[w:], F(0))


# ----------------------------------------------------------------------------- 二項／卡方（與 R binom.test、chisq.test 一致）
def binom_upper(x: int, n: int, p: F) -> F:
    """P(X ≥ x)，X ~ Bin(n, p)：binom.test(alternative = "greater") 的 p 值（精確分數）。"""
    return sum((F(math.comb(n, k)) * p ** k * (1 - p) ** (n - k) for k in range(x, n + 1)), F(0))


def _binom_upper_f(x: int, n: int, p: float) -> float:
    return math.fsum(math.comb(n, k) * p ** k * (1 - p) ** (n - k) for k in range(x, n + 1))


def clopper_lower_greater(x: int, n: int, conf: float = 0.95) -> float:
    """單尾（greater）Clopper-Pearson 下界＝qbeta(1 − conf, x, n − x + 1)：解 P(Bin(n, π) ≥ x) = 1 − conf（二分 200 次）。"""
    if x == 0:
        return 0.0
    alpha = 1 - conf
    lo, hi = 0.0, 1.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if _binom_upper_f(x, n, mid) < alpha:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def chisq_gof(obs: Sequence[int], p: Sequence[F]) -> Dict[str, float]:
    """chisq.test(x, p = p)：適合度卡方統計量、自由度、上尾 p 值（df = 1 時以 erfc 精確計算）。"""
    n = sum(obs)
    exp_ = [F(n) * pi for pi in p]
    stat = sum((F(o) - e) ** 2 / e for o, e in zip(obs, exp_))
    df = len(obs) - 1
    if df != 1:
        raise ValueError("本章只用 df = 1")
    pval = math.erfc(math.sqrt(float(stat) / 2))
    return {"statistic": float(stat), "df": df, "p_value": pval, "expected": [float(e) for e in exp_], "stat_exact": stat}


# ----------------------------------------------------------------------------- table_audit（12 場賭桌總帳）
TABLE_AUDIT: List[Dict[str, object]] = [
    {"table": "大賭廳一號(11/16)", "rounds": 12, "exp_wins": "5.01", "obs_wins": 5},
    {"table": "大賭廳三號(11/16)", "rounds": 20, "exp_wins": "8.35", "obs_wins": 8},
    {"table": "大賭廳五號(11/17)", "rounds": 16, "exp_wins": "6.66", "obs_wins": 7},
    {"table": "大賭廳一號(11/17)", "rounds": 24, "exp_wins": "9.59", "obs_wins": 9},
    {"table": "藍廳(11/17)", "rounds": 8, "exp_wins": "3.24", "obs_wins": 3},
    {"table": "大賭廳三號(11/18)", "rounds": 26, "exp_wins": "11.42", "obs_wins": 12},
    {"table": "大賭廳五號(11/18)", "rounds": 20, "exp_wins": "8.78", "obs_wins": 9},
    {"table": "藍廳(11/18)", "rounds": 12, "exp_wins": "5.44", "obs_wins": 5},
    {"table": "大賭廳一號(11/19)", "rounds": 28, "exp_wins": "12.22", "obs_wins": 12},
    {"table": "大賭廳三號(11/19)", "rounds": 22, "exp_wins": "9.15", "obs_wins": 9},
    {"table": "大賭廳五號(11/19)", "rounds": 20, "exp_wins": "9.15", "obs_wins": 9},
    {"table": "藍廳(今晚・努兒)", "rounds": 12, "exp_wins": "4.04", "obs_wins": 9},
]


def ols(xs: Sequence[F], ys: Sequence[F]) -> Dict[str, object]:
    """lm(y ~ x)：係數、殘差、槓桿值以精確分數計算；rstandard、z_res、R² 最後才轉浮點。"""
    n = len(xs)
    mx = sum(xs, F(0)) / n
    my = sum(ys, F(0)) / n
    sxx = sum(((x - mx) ** 2 for x in xs), F(0))
    sxy = sum(((x - mx) * (y - my) for x, y in zip(xs, ys)), F(0))
    syy = sum(((y - my) ** 2 for y in ys), F(0))
    b = sxy / sxx
    a = my - b * mx
    fitted = [a + b * x for x in xs]
    res = [y - f for y, f in zip(ys, fitted)]
    rss = sum((r * r for r in res), F(0))
    hat = [F(1, n) + (x - mx) ** 2 / sxx for x in xs]
    sigma = math.sqrt(float(rss / (n - 2)))
    sd_res = math.sqrt(float(rss / (n - 1)))
    rstd = [float(r) / (sigma * math.sqrt(float(1 - h))) for r, h in zip(res, hat)]
    z = [float(r) / sd_res for r in res]
    r2 = 1 - rss / syy
    se_b = sigma / math.sqrt(float(sxx))
    se_a = sigma * math.sqrt(float(F(1, n) + mx * mx / sxx))
    return {"a": a, "b": b, "fitted": fitted, "res": res, "hat": hat, "rss": rss, "sigma": sigma, "rstandard": rstd,
            "z_res": z, "r2": r2, "adj_r2": 1 - (1 - r2) * F(n - 1, n - 2), "se_a": se_a, "se_b": se_b,
            "t_b": float(b) / se_b, "t_a": float(a) / se_a, "outlier_idx": max(range(n), key=lambda i: abs(res[i])) + 1}


# ----------------------------------------------------------------------------- 參考局彙整
def reference() -> Dict[str, object]:
    main = run_main()
    blue = run_blue()
    br = blue["rounds"]
    ps = [x["p_call"] for x in br]  # type: ignore[index]
    W = int(blue["wins"])  # type: ignore[arg-type]
    dist12 = pb_dist(ps)
    p8 = ps[:8]
    w8 = sum(1 for x in br[:8] if x["win"])  # type: ignore[index]
    dist8 = pb_dist(p8)
    p_bar8 = sum(p8, F(0)) / 8
    bets = main["hands"]
    pw = [h["p_win"] for h in bets]  # type: ignore[index]
    wins_main = sum(1 for h in bets if h["win"])  # type: ignore[index]
    p_main = sum(pw, F(0)) / len(pw)
    ct = chisq_gof([wins_main, len(pw) - wins_main], [p_main, 1 - p_main])
    xs = [F(str(r["exp_wins"])) for r in TABLE_AUDIT]
    ys = [F(int(r["obs_wins"])) for r in TABLE_AUDIT]  # type: ignore[arg-type]
    fit = ols(xs, ys)
    h3 = next(h for h in bets if h["hand"] == 3)
    h11 = next(h for h in bets if h["hand"] == 11)
    return {"main": main, "blue": blue, "dist12": dist12, "dist8": dist8, "w8": w8, "p_bar8": p_bar8, "main_pw": pw,
            "main_wins": wins_main, "p_main": p_main, "chisq_main": ct, "fit": fit, "h3": h3, "h11": h11}


def _f(x: object) -> float:
    return float(x)  # type: ignore[arg-type]


def build_truth() -> Dict[str, object]:
    R = reference()
    main, blue, fit = R["main"], R["blue"], R["fit"]
    h3, h11 = R["h3"], R["h11"]

    def hand_json(h: Dict[str, object]) -> Dict[str, object]:
        out = {k: (_f(v) if isinstance(v, F) else v) for k, v in h.items()}
        return out

    br = blue["rounds"]  # type: ignore[index]
    ps = [x["p_call"] for x in br]
    bt8 = binom_upper(int(R["w8"]), 8, R["p_bar8"])  # type: ignore[arg-type]
    return {
        "meta": {"version": "1.0", "model": "sp3_model.py", "seed_main": SEED_MAIN, "seed_blue": SEED_BLUE,
                 "rules": {"start_bank": START_BANK, "target": TARGET, "min_bet": MIN_BET, "table_max": TABLE_MAX, "max_hands": MAX_HANDS,
                           "playable": list(PLAYABLE), "tier_ratio": {k: _f(v) for k, v in TIER_RATIO.items()},
                           "blue_stakes": BLUE_STAKES}},
        "decks": {"main": [[r, s] for r, s in MAIN_DECK], "blue": [[r, s] for r, s in BLUE_DECK]},
        "main_ref": {"hands": [hand_json(h) for h in main["hands"]], "events": main["events"], "final": main["final"],  # type: ignore[index]
                     "reached_hand": main["reached_hand"], "end": main["end"], "hand_clock": HAND_CLOCK},  # type: ignore[index]
        "blue_ref": {"rounds": [hand_json(x) for x in br], "deads": blue["deads"], "net": blue["net"], "susp": blue["susp"],  # type: ignore[index]
                     "flag": blue["flag"], "wins": blue["wins"], "seconds": blue["seconds"], "lr": _f(blue["lr"]),  # type: ignore[index]
                     "exp_wins": _f(sum(ps, F(0))), "tail": _f(sum(R["dist12"][int(blue["wins"]):], F(0))),  # type: ignore[index,arg-type]
                     "mid_p": _f(sum(R["dist12"][int(blue["wins"]):], F(0)) - R["dist12"][int(blue["wins"])] / 2),  # type: ignore[index,arg-type]
                     "pb12": [_f(v) for v in R["dist12"]], "tail8": _f(sum(R["dist8"][int(R["w8"]):], F(0))),  # type: ignore[index,arg-type]
                     "clock": BLUE_CLOCK},
        "r_tasks": {
            "r1": {"rem_h3": h3["counts"], "tide": h3["tide"], "p_up": _f(h3["p_up"]), "p_down": _f(h3["p_down"]), "p_tie": _f(h3["p_tie"]),
                   "ev_up": _f(h3["ev_up"]), "ev_down": _f(h3["ev_down"]), "ev_tie": _f(h3["ev_tie"])},
            "r2": {"rem_h11": h11["counts"], "tide": h11["tide"], "p_up11": _f(h11["p_up"]), "p_dn11": _f(h11["p_down"]), "p_ti11": _f(h11["p_tie"]),
                   "ev_up11": _f(h11["ev_up"]), "ev_tie": _f(h11["ev_tie"]), "f_up11": h11["f_up"], "f_tie": h11["f_tie"]},
            "r3": {"n8": 8, "obs8": R["w8"], "exp8": _f(sum(ps[:8], F(0))), "p_bar8": _f(R["p_bar8"]), "p_value": _f(bt8),
                   "conf_lo": clopper_lower_greater(int(R["w8"]), 8), "estimate": int(R["w8"]) / 8},  # type: ignore[arg-type]
            "r4": {"obs_blue": blue["wins"], "p_pb": _f(sum(R["dist12"][int(blue["wins"]):], F(0))),  # type: ignore[index,arg-type]
                   "main_n": len(R["main_pw"]), "main_obs": [R["main_wins"], len(R["main_pw"]) - R["main_wins"]],  # type: ignore[arg-type,operator]
                   "p_main": _f(R["p_main"]), "main_exp": _f(sum(R["main_pw"], F(0))), "chisq_stat": R["chisq_main"]["statistic"],  # type: ignore[index]
                   "chisq_p": R["chisq_main"]["p_value"]},  # type: ignore[index]
            "r5": {"rows": [{"table": r["table"], "rounds": r["rounds"], "exp_wins": float(str(r["exp_wins"])), "obs_wins": r["obs_wins"]} for r in TABLE_AUDIT],
                   "intercept": _f(fit["a"]), "slope": _f(fit["b"]), "residuals": [_f(v) for v in fit["res"]],  # type: ignore[index]
                   "fitted": [_f(v) for v in fit["fitted"]], "rstandard": fit["rstandard"], "z_res": fit["z_res"],  # type: ignore[index]
                   "r2": _f(fit["r2"]), "sigma": fit["sigma"], "outlier_idx": fit["outlier_idx"]},  # type: ignore[index]
            "r6": {"q_noor": [_f(x["q_noor"]) for x in br], "p_call": [_f(x["p_call"]) for x in br],
                   "cum_lr": [_f(x["cum_lr"]) for x in br], "total_lr": _f(blue["lr"])},  # type: ignore[index]
        },
    }


# ----------------------------------------------------------------------------- 交叉驗證表（Python 端）
def py_check_rows() -> List[Tuple[str, str, float, str]]:
    R = reference()
    rows: List[Tuple[str, str, float, str]] = []

    def add(section: str, key: str, v: object) -> None:
        exact = f"{v.numerator}/{v.denominator}" if isinstance(v, F) else ""
        rows.append((section, key, float(v), exact))  # type: ignore[arg-type]

    for h in R["main"]["hands"]:  # type: ignore[index]
        k = f"H{h['hand']:02d}"
        for f in ("p_up", "p_down", "p_tie", "ev_up", "ev_down", "ev_tie", "f_up", "f_down", "f_tie"):
            add("main", f"{k}.{f}", h[f])
        add("main", f"{k}.bet_amt", h["bet_amt"])
        add("main", f"{k}.net", h["net"])
        add("main", f"{k}.bank", h["bank"])
    add("main", "final", R["main"]["final"])  # type: ignore[index]
    st = h11_staking()
    for i, s in enumerate(st["stakes"]):  # type: ignore[arg-type]
        for f in ("up_net", "tie_net", "up_times", "down_times", "tie_times", "up_final", "down_final", "tie_final"):
            v = st[f][i]  # type: ignore[index]
            add("stake", f"H11.s{s}.{f}", v)
    add("stake", "H11.best", st["best"])
    add("main", "reached_hand", R["main"]["reached_hand"])  # type: ignore[index]
    for label, ov in (("h8B", {8: ("DOWN", 300)}), ("h8C", {8: ("DOWN", 1000)}), ("h20_skip", {20: ("DOWN", 100)}), ("h20_oscar", {20: ("UP", 500)})):
        m = run_main(ov)
        add("branch", f"{label}.final", m["final"])
        add("branch", f"{label}.reached_hand", m["reached_hand"] or 0)
    for x in R["blue"]["rounds"]:  # type: ignore[index]
        k = f"R{x['round']:02d}"
        add("blue", f"{k}.p_call", x["p_call"])
        add("blue", f"{k}.q_noor", x["q_noor"])
        add("blue", f"{k}.cum_lr", x["cum_lr"])
        add("blue", f"{k}.card", x["card"])
        add("blue", f"{k}.cum", x["cum"])
        add("blue", f"{k}.susp", x["susp"])
    add("blue", "net", R["blue"]["net"])  # type: ignore[index]
    add("blue", "wins", R["blue"]["wins"])  # type: ignore[index]
    add("blue", "lr", R["blue"]["lr"])  # type: ignore[index]
    for k, v in enumerate(R["dist12"]):  # type: ignore[arg-type]
        add("pb", f"pb12.k{k:02d}", v)
    ps = [x["p_call"] for x in R["blue"]["rounds"]]  # type: ignore[index]
    add("pb", "exp12", sum(ps, F(0)))
    add("pb", "tail12", sum(R["dist12"][int(R["blue"]["wins"]):], F(0)))  # type: ignore[index,arg-type]
    add("pb", "tail8", sum(R["dist8"][int(R["w8"]):], F(0)))  # type: ignore[index,arg-type]
    add("r3", "p_bar8", R["p_bar8"])
    add("r3", "obs8", R["w8"])
    add("r3", "binom_p", binom_upper(int(R["w8"]), 8, R["p_bar8"]))  # type: ignore[arg-type]
    add("r3", "conf_lo", clopper_lower_greater(int(R["w8"]), 8))  # type: ignore[arg-type]
    add("r4", "main_n", len(R["main_pw"]))  # type: ignore[arg-type]
    add("r4", "main_wins", R["main_wins"])
    add("r4", "main_exp", sum(R["main_pw"], F(0)))  # type: ignore[arg-type]
    add("r4", "p_main", R["p_main"])
    add("r4", "chisq_stat", R["chisq_main"]["stat_exact"])  # type: ignore[index]
    add("r4", "chisq_p", R["chisq_main"]["p_value"])  # type: ignore[index]
    fit = R["fit"]
    add("r5", "intercept", fit["a"])  # type: ignore[index]
    add("r5", "slope", fit["b"])  # type: ignore[index]
    add("r5", "r2", fit["r2"])  # type: ignore[index]
    add("r5", "sigma", fit["sigma"])  # type: ignore[index]
    add("r5", "outlier_idx", fit["outlier_idx"])  # type: ignore[index]
    for i in range(12):
        add("r5", f"res{i + 1:02d}", fit["res"][i])  # type: ignore[index]
        add("r5", f"rstd{i + 1:02d}", fit["rstandard"][i])  # type: ignore[index]
        add("r5", f"z{i + 1:02d}", fit["z_res"][i])  # type: ignore[index]
    return rows


# ----------------------------------------------------------------------------- 產出檔案
BUILD_DIR = Path(__file__).resolve().parents[1]
GAME_DATA = BUILD_DIR / "game" / "public" / "data" / "sp3_truth.json"
PY_CHECK = BUILD_DIR / "stats_py" / "sp3_py_check.csv"
R_AUDIT = BUILD_DIR / "stats_r" / "table_audit.csv"
R_BLUE = BUILD_DIR / "stats_r" / "blue12_ref.csv"


def main() -> None:
    truth = build_truth()
    GAME_DATA.write_text(json.dumps(truth, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    with PY_CHECK.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["section", "key", "py_value", "exact_fraction"])
        for s, k, v, e in py_check_rows():
            w.writerow([s, k, repr(v), e])
    with R_AUDIT.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["table", "rounds", "exp_wins", "obs_wins"])
        for r in TABLE_AUDIT:
            w.writerow([r["table"], r["rounds"], r["exp_wins"], r["obs_wins"]])
    blue = run_blue()
    with R_BLUE.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["round", "stake", "tide", "call", "card", "win", "remain_n", "w", "deal_pos"] + [f"c{i}" for i in range(1, 10)])
        for x in blue["rounds"]:  # type: ignore[index]
            w.writerow([x["round"], x["stake"], x["tide"], x["call"], x["card"], int(x["win"]), x["remain_n"], x["w"], x["deal_pos"]] + list(x["counts"]))
    print(f"wrote {GAME_DATA.name}, {PY_CHECK.name}, {R_AUDIT.name}, {R_BLUE.name}")


if __name__ == "__main__":
    main()
