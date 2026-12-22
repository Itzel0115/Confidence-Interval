"""模擬驗證的 Python 端：第三章一萬盒牌、第四章港區追逐。

規則直接呼叫 sp3_model.py 與 sp4_model.py，不另寫一份。
第三章的抽牌順序與種子沿用報告第二版的補充程式 ch3_sim.py，所以會得到同一組數字
（只看潮線 −5.74、記牌 20.94、配對差 26.68）。
第四章直接呼叫 harbor_mc()，種子與 conditional_mc() 的 D3 相同。

用法（專案根目錄）：
  python BUILD/stats_py/sim_reference.py            重算並與已存的 sim_py_reference.csv 比對，不寫檔
  python BUILD/stats_py/sim_reference.py --write    重算並寫入 BUILD/stats_r/sim_py_reference.csv
"""
from __future__ import annotations

import csv
import random
import statistics as st
import sys
from functools import lru_cache
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sp3_model as m3  # noqa: E402
import sp4_model as m4  # noqa: E402

OUT = Path(__file__).resolve().parents[1] / "stats_r" / "sim_py_reference.csv"
BOXES, HANDS, SEED3 = 10_000, 24, 20261222


def tideline(boxes: int = BOXES, seed: int = SEED3) -> dict[str, list[float]]:
    """每盒 24 手、每手固定押 100 元；回傳各策略每盒的平均每手淨利。"""
    rng = random.Random(seed)
    decks, coins = [], []
    for _ in range(boxes):
        d = [v for v in range(1, 10) for _ in range(4)]
        rng.shuffle(d)
        decks.append(d)
        coins.append([rng.randrange(2) for _ in range(HANDS)])
    # 籌碼設很大，recommend() 只決定方向，注額固定 100 元
    rec = lru_cache(None)(lambda t, c: m3.recommend(t, c, 10**6)["kind"])
    settle = lru_cache(None)(m3.settle)

    def play(deck: list[int], coin: list[int], strategy: str) -> float:
        counts = [4] * 9
        t = deck[0]
        counts[t - 1] -= 1
        i, h, net = 1, 0, 0
        while h < HANDS:
            x = deck[i]
            i += 1
            if t in (1, 9):  # 死潮：不下注，再翻一張
                t = x
                counts[t - 1] -= 1
                continue
            if strategy == "count":
                kind = rec(t, tuple(counts))
            else:
                kind = "UP" if t < 5 else "DOWN" if t > 5 else ("UP", "DOWN")[coin[h]]
            net += settle(kind, t, x, 100)
            counts[x - 1] -= 1
            t = x
            h += 1
        return net / HANDS

    y = {s: [play(d, c, s) for d, c in zip(decks, coins)] for s in ("tide", "count")}
    y["diff"] = [a - b for a, b in zip(y["count"], y["tide"])]
    return y


def rows() -> list[list[object]]:
    out: list[list[object]] = []
    for name, x in tideline().items():
        out.append(["sp3", name, "net_per_hand", BOXES, SEED3, st.mean(x), st.stdev(x)])
    fixed = m4.DECISION_FIXED["D3"]
    runs = [
        ("d3_cross", 20_000, {"d3": "cross"}, m4.SEED + 5030, fixed),
        ("d3_detour", 20_000, {"d3": "detour"}, m4.SEED + 5031, fixed),
        ("start_uphill", 200_000, None, m4.SEED, ()),
        ("start_canal", 200_000, {"d6": "canal"}, m4.SEED, ()),
    ]
    for name, n, pol, seed, keys in runs:
        r = m4.harbor_mc(n, pol, seed=seed, fixed_keys=keys)
        dd = r["damage_dist"]
        var = sum(i * i * p for i, p in enumerate(dd)) - r["mean_damage"] ** 2
        for k in ("on_time", "clean", "bridge_open", "B_lost"):
            p = r[k]
            out.append(["sp4", name, k, n, seed, p, (p * (1 - p) * n / (n - 1)) ** 0.5])
        out.append(["sp4", name, "mean_damage", n, seed, r["mean_damage"], (var * n / (n - 1)) ** 0.5])
    return out


def main() -> None:
    data = rows()
    for r in data:
        print(f"{r[0]} {r[1]:<13}{r[2]:<13} n={r[3]:>6} seed={r[4]} mean={r[5]:.6f} sd={r[6]:.6f}")
    if "--write" in sys.argv:
        with OUT.open("w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(["chapter", "strategy", "metric", "n", "seed", "mean", "sd"])
            w.writerows([*r[:5], repr(float(r[5])), repr(float(r[6]))] for r in data)
        print("wrote", OUT.name)
        return
    with OUT.open(encoding="utf-8") as f:
        saved = list(csv.DictReader(f))
    gap = max(max(abs(float(s["mean"]) - r[5]), abs(float(s["sd"]) - r[6])) for s, r in zip(saved, data, strict=True))
    print(f"compared with {OUT.name}: rows {len(saved)}, max_abs_diff {gap:.3e}")
    if gap >= 1e-9:
        sys.exit("SIMULATION REFERENCE CHANGED")


if __name__ == "__main__":
    main()
