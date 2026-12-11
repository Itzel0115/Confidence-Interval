"""產生 SP2 真理檔與交叉比對 CSV：
- BUILD/game/public/data/sp2_truth.json
- BUILD/stats_py/sp2_py_check.csv
- BUILD/stats_r/travel_weeks.csv
- BUILD/stats_r/oscar_log.csv
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

from sp2_model import (
    CHECK_PAGE,
    OSCAR_LOG,
    SCENARIOS,
    TRAVEL_WEEKS,
    base_rate_grid,
    build_truth_dict,
    calibration_row_stats,
    sample_ci_summary,
)

BUILD_DIR = Path(__file__).resolve().parent.parent
GAME_DATA = BUILD_DIR / "game" / "public" / "data" / "sp2_truth.json"
PY_CHECK = BUILD_DIR / "stats_py" / "sp2_py_check.csv"
R_WEEKS = BUILD_DIR / "stats_r" / "travel_weeks.csv"
R_LOG = BUILD_DIR / "stats_r" / "oscar_log.csv"


def main() -> None:
    truth = build_truth_dict()
    GAME_DATA.parent.mkdir(parents=True, exist_ok=True)
    GAME_DATA.write_text(json.dumps(truth, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # 輸出給 R 端獨立讀檔之原始資料
    with R_WEEKS.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["week", "travelers", "list_size"])
        w.writeheader()
        w.writerows(TRAVEL_WEEKS)

    with R_LOG.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["read_id", "year", "op", "read_type", "verified"])
        w.writeheader()
        for r in OSCAR_LOG:
            w.writerow({
                "read_id": r["read_id"],
                "year": r["year"],
                "op": r["op"],
                "read_type": r["read_type"],
                "verified": "TRUE" if r["verified"] else "FALSE",
            })

    # 輸出逐列檢核表（與 verify_sp2.R 比對）
    rows = []

    def add(section: str, key: str, val: float, exact: str = "") -> None:
        rows.append((section, key, f"{float(val):.16g}", exact))

    for name, ours, sens, fpr in SCENARIOS:
        g = base_rate_grid(ours, sens, fpr)
        add("grid", f"{name}.tp", float(g["tp"]), str(g["tp"]))
        add("grid", f"{name}.fp", float(g["fp"]), str(g["fp"]))
        add("grid", f"{name}.list_len", float(g["list_len"]), str(g["list_len"]))
        add("grid", f"{name}.ppv", float(g["ppv"]), str(g["ppv"]))
        if g["enrich"] is not None:
            add("grid", f"{name}.enrich", float(g["enrich"]), str(g["enrich"]))

    for col in ("travelers", "list_size"):
        s = sample_ci_summary([r[col] for r in TRAVEL_WEEKS])
        for k in ("mean", "sd", "se", "t_crit", "ci95_lo", "ci95_hi", "q05", "q25", "q50", "q75", "q95"):
            add("weeks", f"{col}.{k}", float(s[k]), s["mean_exact"] if k == "mean" else "")

    for row in CHECK_PAGE:
        c = calibration_row_stats(row)
        for k in (
            "hit_rate", "hit_odds", "prior_odds", "tpr", "fpr",
            "lr_pos", "lr_neg", "se_log", "ci95_lo", "ci95_hi",
            "p030_point", "p030_ci_lo", "p030_ci_hi",
        ):
            exact_key = f"{k}_exact"
            add("calib", f"{row.key}.{k}", float(c[k]), str(c.get(exact_key, "")))

    with PY_CHECK.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["section", "key", "py_value", "exact_fraction"])
        w.writerows(rows)

    print(f"Generated {GAME_DATA} and {len(rows)} check rows -> {PY_CHECK}")


if __name__ == "__main__":
    main()
