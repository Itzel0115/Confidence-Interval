"""產出 SP1 真理層：
  - BUILD/game/public/data/sp1_truth.json   （遊戲唯一數值來源）
  - BUILD/stats_py/sp1_py_check.csv         （供 R 交叉比對）
  - BUILD/stats_r/tram_log.csv              （v2.1 熱身資料集，R 獨立讀入驗證）
  - 同步複製 BUILD/contracts/ch1_script.json → BUILD/game/public/data/ch1_script.json

用法：python generate_truth.py
寫檔前會先以合約 §2.2 鎖定表（四位小數）自我稽核，不符即中止。
"""
from __future__ import annotations

import csv
import json
import shutil
import sys
from fractions import Fraction as F
from pathlib import Path

import sp1_model as m

HERE = Path(__file__).resolve().parent
BUILD = HERE.parent
DATA_DIR = BUILD / "game" / "public" / "data"
TRUTH_JSON = DATA_DIR / "sp1_truth.json"
PY_CSV = HERE / "sp1_py_check.csv"
CONTRACT_SCRIPT = BUILD / "contracts" / "ch1_script.json"
TRAM_CSV = BUILD / "stats_r" / "tram_log.csv"

POSTERIOR_KEYS = ["NONE", "E1", "E1+E2", "E1+E3", "E1+E2+E3", "E1+E4",
                  "E1+E2+E4", "E1+E3+E4", "E1+E2+E3+E4"]
REMEDY_KEYS = POSTERIOR_KEYS[1:]
HIT_KEYS = ["E1", "E1+E2", "E1+E3", "E1+E2+E3", "E1+E4", "E1+E2+E4", "E1+E3+E4", "E1+E2+E3+E4"]

# 合約 BUILD_SPEC §2.2 鎖定值（四位小數）
LOCKED = {
    ("posterior", "NONE"): (0.3333, 0.3333, 0.3333),
    ("posterior", "E1"): (0.2000, 0.2000, 0.6000),
    ("posterior", "E1+E2"): (0.0182, 0.2455, 0.7364),
    ("posterior", "E1+E3"): (0.0118, 0.2471, 0.7412),
    ("posterior", "E1+E2+E3"): (0.0109, 0.2473, 0.7419),
    ("posterior", "E1+E4"): (0.0277, 0.8892, 0.0831),
    ("posterior", "E1+E2+E4"): (0.0021, 0.9126, 0.0853),
    ("posterior", "E1+E3+E4"): (0.0014, 0.9133, 0.0853),
    ("posterior", "E1+E2+E3+E4"): (0.0012, 0.9134, 0.0853),
    ("remedy_exclude_C", "E1"): (0.5000, 0.5000),
    ("remedy_exclude_C", "E1+E2"): (0.0690, 0.9310),
    ("remedy_exclude_C", "E1+E3"): (0.0455, 0.9545),
    ("remedy_exclude_C", "E1+E2+E3"): (0.0420, 0.9580),
    ("remedy_exclude_C", "E1+E4"): (0.0302, 0.9698),
    ("remedy_exclude_C", "E1+E2+E4"): (0.0023, 0.9977),
    ("remedy_exclude_C", "E1+E3+E4"): (0.0015, 0.9985),
    ("remedy_exclude_C", "E1+E2+E3+E4"): (0.0014, 0.9986),
    ("remedy_exclude_A", "E1"): (0.2500, 0.7500),
    ("remedy_exclude_A", "E1+E2"): (0.2500, 0.7500),
    ("remedy_exclude_A", "E1+E3"): (0.2500, 0.7500),
    ("remedy_exclude_A", "E1+E2+E3"): (0.2500, 0.7500),
    ("remedy_exclude_A", "E1+E4"): (0.9146, 0.0854),
    ("remedy_exclude_A", "E1+E2+E4"): (0.9146, 0.0854),
    ("remedy_exclude_A", "E1+E3+E4"): (0.9146, 0.0854),
    ("remedy_exclude_A", "E1+E2+E3+E4"): (0.9146, 0.0854),
    ("prior_expected_hit_rate", "E1"): (0.6000,),
    ("prior_expected_hit_rate", "E1+E2"): (0.7344,),
    ("prior_expected_hit_rate", "E1+E3"): (0.7836,),
    ("prior_expected_hit_rate", "E1+E2+E3"): (0.7856,),
    ("prior_expected_hit_rate", "E1+E4"): (0.8424,),
    ("prior_expected_hit_rate", "E1+E2+E4"): (0.8912,),
    ("prior_expected_hit_rate", "E1+E3+E4"): (0.9097,),
    ("exit_sequence", "arcade_R"): (0.5263, 0.3883, 0.2662),
    ("exit_sequence", "harbor_R"): (0.5263, 0.7874, 0.6791, 0.5474, 0.4087),
    ("exit_sequence", "arcade_S"): (0.3125, 0.2062, 0.1292),
    ("exit_sequence", "harbor_S"): (0.3125, 0.6024, 0.4640, 0.3310, 0.2204),
}


def frac_str(x: F) -> str:
    return f"{x.numerator}/{x.denominator}"


def collect_rows():
    """回傳 [(section, key, component, Fraction)]，CSV 與 JSON 共用。"""
    rows = []
    for k in POSTERIOR_KEYS:
        p = m.posterior(m.parse_key(k))
        rows += [("posterior", k, c, p[c]) for c in m.CANDIDATES]
    for k in ("E1+E2+E3", "E1+E2+E3+E4"):
        p = m.posterior(m.parse_key(k), model="independent")
        rows += [("posterior_independent_ref", k, c, p[c]) for c in m.CANDIDATES]
    p = m.posterior(m.parse_key("E1+E2+E3"), model="fully_dependent")
    rows += [("posterior_fully_dependent_ref", "E1+E2+E3", c, p[c]) for c in m.CANDIDATES]
    for k in REMEDY_KEYS:
        s = m.parse_key(k)
        pc = m.posterior(s, excluded="C")
        rows += [("remedy_exclude_C", k, c, pc[c]) for c in ("A", "B")]
        pa = m.posterior(s, excluded="A")
        rows += [("remedy_exclude_A", k, c, pa[c]) for c in ("B", "C")]
    for k in HIT_KEYS:
        buy = m.parse_key(k) - {"E1"}
        rows.append(("prior_expected_hit_rate", k, "hit", m.prior_expected_hit_rate(buy)))
    rows.append(("prior_expected_hit_rate_independent", "E1+E2+E3", "hit",
                 m.prior_expected_hit_rate({"E2", "E3"}, model="independent")))
    for e in m.EVIDENCE_IDS:
        rows.append(("evidence_lr", e, "yes", m.odds_lr(e, 1)))
        rows.append(("evidence_lr", e, "no", m.odds_lr(e, 0)))
    for cls in ("N", "S", "R", "C"):
        rows.append(("exit_lr", cls, "lr", m.EXIT_LR[cls]))
    for name, seq in m.EXIT_SEQUENCES.items():
        vals = m.follow_update(m.EXIT_P0, seq)
        rows += [("exit_sequence", name, str(i + 1), v) for i, v in enumerate(vals)]
    # v2.1：熱身資料集摘要與 R 實作 2 權重向量
    for comp, v in m.tram_summary(m.tram_log()).items():
        rows.append(("tram_log", "summary", comp, v))
    for e in m.EVIDENCE_IDS:
        rows += [("r_lab_vector", m.R_VECTOR_NAMES[e], c, v) for c, v in zip(m.CANDIDATES, m.lr_vector(e))]
    rows += [("r_lab_vector", "joint_employ", c, v) for c, v in zip(m.CANDIDATES, m.joint_employ_vector())]
    clock, _ = m.simulate_platform_clock([("request", "E2"), ("think", 5), ("request", "E3"), ("think", 5)])
    rows.append(("timeline_v8", "E2_E3_think5", "clock_s", clock))
    rows.append(("timeline_v8", "E2_E3_think5", "E4_preview_s", clock + m.EVIDENCE["E4"].cost_s))
    return rows


def audit(rows) -> None:
    idx = {}
    for sec, key, comp, v in rows:
        idx.setdefault((sec, key), []).append(v)
    bad = []
    for sk, expected in LOCKED.items():
        got = idx.get(sk)
        if got is None or len(got) != len(expected):
            bad.append((sk, expected, got))
            continue
        for g, e in zip(got, expected):
            if abs(float(g) - e) > 5e-5 + 1e-12:
                bad.append((sk, expected, [round(float(x), 6) for x in got]))
                break
    tram = dict(zip(["n", "late_count", "ontime_rate"], idx[("tram_log", "summary")][:3]))
    if tram != {"n": 90, "late_count": 2, "ontime_rate": F(88, 90)}:
        bad.append(("tram_log", "n=90 / late=2 / 88/90", tram))
    ind = idx[("prior_expected_hit_rate_independent", "E1+E2+E3")][0]
    if round(float(ind), 3) != 0.859:
        bad.append(("indep_e23", 0.859, float(ind)))
    if bad:
        for b in bad:
            print("[AUDIT FAIL]", b, file=sys.stderr)
        raise SystemExit("合約鎖定值稽核失敗，未寫出任何檔案")


def build_truth(rows):
    def section(sec):
        out = {}
        for s, key, comp, v in rows:
            if s == sec:
                out.setdefault(key, {})[comp] = float(v)
        return out

    def section_exact(sec):
        out = {}
        for s, key, comp, v in rows:
            if s == sec:
                out.setdefault(key, {})[comp] = frac_str(v)
        return out

    hit = {k: v["hit"] for k, v in section("prior_expected_hit_rate").items()}
    seqs = {k: [v[str(i + 1)] for i in range(len(v))] for k, v in section("exit_sequence").items()}
    return {
        "meta": {
            "version": "2.1",
            "model": "S-01_dependent_joint",
            "icon_grid_seed": 20261119,
            "generator": "BUILD/stats_py/generate_truth.py",
            "precision_note": "所有數值以 fractions.Fraction 精確計算後轉 float；exact 區段保留分數字串",
            "data_note": "規則定義之合成情境模型（非真實資料）；Python 精確解＋R 獨立重算交叉比對",
        },
        "platform": {
            "candidates": {c: {"desc": m.CANDIDATE_DESC[c]} for c in m.CANDIDATES},
            "prior": {c: float(m.PRIOR[c]) for c in m.CANDIDATES},
            "deadline_s": m.DEADLINE_S,
            "think_scale": float(m.THINK_SCALE),
            "evidence": {
                e.ev_id: {
                    "label": e.label, "source": e.source, "cost_s": e.cost_s,
                    "p_courier": float(e.p_courier), "p_not_courier": float(e.p_not_courier),
                    "obs": {c: e.obs[i] for i, c in enumerate(m.CANDIDATES)},
                    "group": e.group,
                    "lr_yes": float(m.odds_lr(e.ev_id, 1)), "lr_no": float(m.odds_lr(e.ev_id, 0)),
                } for e in m.EVIDENCE.values()
            },
            "joint_e2_e3": {f"{a}{b}": [float(pc), float(pn)] for (a, b), (pc, pn) in m.JOINT_E2_E3.items()},
            "posteriors": section("posterior"),
            "posteriors_independent_ref": section("posterior_independent_ref"),
            "posteriors_fully_dependent_ref": section("posterior_fully_dependent_ref"),
            "remedy_exclude_C": section("remedy_exclude_C"),
            "remedy_exclude_A": section("remedy_exclude_A"),
            "prior_expected_hit_rate": hit,
            "prior_expected_hit_rate_independent_e23": float(
                section("prior_expected_hit_rate_independent")["E1+E2+E3"]["hit"]),
        },
        "remedy": {
            "total_s": 40, "accessible_total_s": 80,
            "chip_s": m.REMEDY_CHIP_S, "pick_s": m.REMEDY_PICK_S, "probe_s": m.REMEDY_PROBE_S,
            "auto_takeover_at_s": m.REMEDY_AUTO_AT_S, "player_action_min_s": m.REMEDY_ACTION_MIN_S,
        },
        "exit": {
            "p0": float(m.EXIT_P0),
            "threshold": float(m.EXIT_THRESHOLD),
            "lr": {k: float(v) for k, v in m.EXIT_LR.items()},
            "class_label": m.EXIT_CLASS_LABEL,
            "sequences": seqs,
            "report_cards": {k: {"accept": list(v["accept"]), "standard": v["standard"]}
                             for k, v in m.REPORT_CARDS.items()},
        },
        "summary_lines": m.SUMMARY_LINES,
        "tram_log": tram_block(),
        "r_lab": {
            "vectors": {k: [v["A"], v["B"], v["C"]] for k, v in section("r_lab_vector").items()},
            "vectors_exact": {k: [v["A"], v["B"], v["C"]] for k, v in section_exact("r_lab_vector").items()},
            "evidence_vector": dict(m.R_VECTOR_NAMES),
            "prior_e1_exact": ["1/5", "1/5", "3/5"],
            "exit_odds0_exact": frac_str(m.EXIT_P0 / (1 - m.EXIT_P0)),
        },
        "exact": {
            "posteriors": section_exact("posterior"),
            "remedy_exclude_C": section_exact("remedy_exclude_C"),
            "remedy_exclude_A": section_exact("remedy_exclude_A"),
            "prior_expected_hit_rate": {k: v["hit"] for k, v in section_exact("prior_expected_hit_rate").items()},
            "exit_lr": {k: frac_str(v) for k, v in m.EXIT_LR.items()},
        },
    }


def tram_block():
    rows = m.tram_log()
    summ = m.tram_summary(rows)
    return {
        "seed": m.TRAM_SEED,
        "late_threshold_min": float(m.TRAM_LATE_MIN),
        "day": [d for d, _ in rows],
        "delay_min": [float(x) for _, x in rows],
        "summary": {k: float(v) for k, v in summ.items()},
        "note": "合成資料（固定種子 20261119）；delay_min >= 2 視為誤點；BUILD/stats_r/tram_log.csv 為同一份資料",
    }


def write_tram_csv(path: Path) -> None:
    with path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["day", "delay_min"])
        for day, d in m.tram_log():
            w.writerow([day, repr(float(d))])


def write_csv(rows, path: Path) -> None:
    with path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["section", "key", "component", "value", "exact"])
        for sec, key, comp, v in rows:
            w.writerow([sec, key, comp, repr(float(v)), frac_str(v)])


def main() -> int:
    rows = collect_rows()
    audit(rows)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    truth = build_truth(rows)
    TRUTH_JSON.write_text(json.dumps(truth, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    write_csv(rows, PY_CSV)
    write_tram_csv(TRAM_CSV)
    if CONTRACT_SCRIPT.exists():
        shutil.copyfile(CONTRACT_SCRIPT, DATA_DIR / "ch1_script.json")
    else:
        print(f"[WARN] 找不到 {CONTRACT_SCRIPT}，未同步台詞", file=sys.stderr)
    print(f"[OK] {len(rows)} rows → {PY_CSV.relative_to(BUILD)}")
    print(f"[OK] truth → {TRUTH_JSON.relative_to(BUILD)}")
    print(f"[OK] tram_log → {TRAM_CSV.relative_to(BUILD)}")
    print(f"[OK] script → {(DATA_DIR / 'ch1_script.json').relative_to(BUILD)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
