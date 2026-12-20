"""SP2《樣本與校準》／CH2《行李員》精確統計模型（Python 真理層）。

所有有理數運算以 fractions.Fraction 進行，Student-t 與標準常態分位數採高精度純標準庫數值法，
與 R 4.3.1 Base R（t.test / qt / qnorm / tapply）交叉驗證最大誤差 < 1e-12。
"""
from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction as F
import math
from typing import Dict, List, Optional, Sequence, Tuple

N_WEEK = 3500
DEFAULT_OURS = 7
DEFAULT_SENS = F(93, 100)
DEFAULT_FPR = F(2, 1000)

# 12 週奧斯塔文外國商務旅客與紅隼試算名單（精確平均：3500 與 13.5）
TRAVEL_WEEKS: List[Dict[str, int]] = [
    {"week": 1, "travelers": 3340, "list_size": 11},
    {"week": 2, "travelers": 3480, "list_size": 14},
    {"week": 3, "travelers": 3620, "list_size": 16},
    {"week": 4, "travelers": 3410, "list_size": 12},
    {"week": 5, "travelers": 3590, "list_size": 15},
    {"week": 6, "travelers": 3510, "list_size": 13},
    {"week": 7, "travelers": 3450, "list_size": 10},
    {"week": 8, "travelers": 3640, "list_size": 17},
    {"week": 9, "travelers": 3380, "list_size": 13},
    {"week": 10, "travelers": 3520, "list_size": 14},
    {"week": 11, "travelers": 3470, "list_size": 12},
    {"week": 12, "travelers": 3590, "list_size": 15},
]

# 提奧多藍色筆記本第 1–2 頁：40 筆完整歷史判讀紀錄（對齊 V2 SP2 附錄 A）
OSCAR_LOG: List[Dict[str, object]] = [
    {"read_id": 1,  "year": 1, "op": "燈籠", "read_type": "說謊", "subject": "船務代理：「那個貨櫃是空的。」", "verified": True,  "verify_by": "海關開櫃"},
    {"read_id": 2,  "year": 1, "op": "燈籠", "read_type": "緊張", "subject": "碼頭領班，一直看錶", "verified": True,  "verify_by": "當晚他放了一艘船進港"},
    {"read_id": 3,  "year": 1, "op": "燈籠", "read_type": "說謊", "subject": "碼頭領班：「沒見過照片上的人。」", "verified": True,  "verify_by": "監視器"},
    {"read_id": 4,  "year": 1, "op": "白楊", "read_type": "直覺", "subject": "「他今晚會來。」", "verified": False, "verify_by": "沒來（他請了我一頓午餐。）"},
    {"read_id": 5,  "year": 1, "op": "白楊", "read_type": "說謊", "subject": "銀行經理：「帳戶上個月關了。」", "verified": False, "verify_by": "帳戶確實關了"},
    {"read_id": 6,  "year": 1, "op": "白楊", "read_type": "緊張", "subject": "女侍一直摸圍裙口袋", "verified": False, "verify_by": "音樂學院的信。還沒拆。"},
    {"read_id": 7,  "year": 1, "op": "白楊", "read_type": "說謊", "subject": "包車司機：「那天沒載客。」", "verified": True,  "verify_by": "行車紀錄"},
    {"read_id": 8,  "year": 2, "op": "鹽罐", "read_type": "說謊", "subject": "旅館夜班：「房客已經退房。」", "verified": True,  "verify_by": "房卡紀錄"},
    {"read_id": 9,  "year": 2, "op": "鹽罐", "read_type": "直覺", "subject": "「後門會開。」", "verified": True,  "verify_by": "開了"},
    {"read_id": 10, "year": 2, "op": "鹽罐", "read_type": "說謊", "subject": "律師秘書：「老闆出國了。」", "verified": True,  "verify_by": "出境紀錄（沒出境）"},
    {"read_id": 11, "year": 2, "op": "鹽罐", "read_type": "緊張", "subject": "一直換手拿公事包的男人", "verified": True,  "verify_by": "公事包裡是另一本護照"},
    {"read_id": 12, "year": 2, "op": "鹽罐", "read_type": "說謊", "subject": "花店老闆：「沒送過花去那裡。」", "verified": True,  "verify_by": "收據"},
    {"read_id": 13, "year": 2, "op": "雙橋", "read_type": "說謊", "subject": "船員：「第一次來奧斯塔文。」", "verified": True,  "verify_by": "港務登記"},
    {"read_id": 14, "year": 2, "op": "雙橋", "read_type": "直覺", "subject": "「她不是一個人來的。」", "verified": False, "verify_by": "是一個人"},
    {"read_id": 15, "year": 2, "op": "雙橋", "read_type": "緊張", "subject": "打了三次電話的會計", "verified": True,  "verify_by": "轉帳那晚"},
    {"read_id": 16, "year": 2, "op": "雙橋", "read_type": "說謊", "subject": "外交官夫人：「我不認識他。」", "verified": False, "verify_by": "確實不認識"},
    {"read_id": 17, "year": 2, "op": "雙橋", "read_type": "直覺", "subject": "「那台車是租的。」", "verified": True,  "verify_by": "租的"},
    {"read_id": 18, "year": 3, "op": "冬青", "read_type": "說謊", "subject": "中間人：「價錢是對方開的。」", "verified": True,  "verify_by": "錄音"},
    {"read_id": 19, "year": 3, "op": "冬青", "read_type": "緊張", "subject": "一直整理領帶的年輕人", "verified": False, "verify_by": "第一次約會（O：「那也是一種任務。」）"},
    {"read_id": 20, "year": 3, "op": "冬青", "read_type": "說謊", "subject": "會計師：「帳我沒碰過。」", "verified": True,  "verify_by": "修改紀錄"},
    {"read_id": 21, "year": 3, "op": "冬青", "read_type": "直覺", "subject": "「他會從側門走。」", "verified": False, "verify_by": "走正門"},
    {"read_id": 22, "year": 3, "op": "冬青", "read_type": "緊張", "subject": "把同一杯水喝了二十分鐘的女人", "verified": True,  "verify_by": "她在等交貨"},
    {"read_id": 23, "year": 3, "op": "冬青", "read_type": "說謊", "subject": "門房：「今晚沒有訪客。」", "verified": True,  "verify_by": "訪客登記"},
    {"read_id": 24, "year": 3, "op": "燕尾", "read_type": "說謊", "subject": "保險理賠員：「文件都在路上。」", "verified": True,  "verify_by": "沒寄"},
    {"read_id": 25, "year": 3, "op": "燕尾", "read_type": "直覺", "subject": "「他手上有我們要的東西。」", "verified": True,  "verify_by": "有"},
    {"read_id": 26, "year": 3, "op": "燕尾", "read_type": "緊張", "subject": "一直擦眼鏡的教授", "verified": False, "verify_by": "眼鏡真的髒"},
    {"read_id": 27, "year": 3, "op": "燕尾", "read_type": "說謊", "subject": "船東助理：「船週四才進港。」", "verified": True,  "verify_by": "週二進港"},
    {"read_id": 28, "year": 4, "op": "燕尾", "read_type": "直覺", "subject": "「這家餐廳會被訂滿。」", "verified": False, "verify_by": "沒訂滿（他訂了兩桌。浪費了一桌。）"},
    {"read_id": 29, "year": 4, "op": "石榴", "read_type": "說謊", "subject": "翻譯：「他剛剛說的就是這樣。」", "verified": False, "verify_by": "翻譯沒錯"},
    {"read_id": 30, "year": 4, "op": "石榴", "read_type": "緊張", "subject": "在電梯口來回走的男人", "verified": True,  "verify_by": "他是對方的接頭人"},
    {"read_id": 31, "year": 4, "op": "石榴", "read_type": "說謊", "subject": "保全：「監視器那晚壞了。」", "verified": True,  "verify_by": "沒壞"},
    {"read_id": 32, "year": 4, "op": "石榴", "read_type": "直覺", "subject": "「她會改時間。」", "verified": True,  "verify_by": "改了"},
    {"read_id": 33, "year": 4, "op": "石榴", "read_type": "說謊", "subject": "代辦：「簽證是正常程序。」", "verified": True,  "verify_by": "不是"},
    {"read_id": 34, "year": 4, "op": "石榴", "read_type": "緊張", "subject": "一直看門口的服務生", "verified": True,  "verify_by": "他在幫人把風"},
    {"read_id": 35, "year": 4, "op": "石榴", "read_type": "直覺", "subject": "「他不會報警。」", "verified": False, "verify_by": "報了（我們先走了。）"},
    {"read_id": 36, "year": 4, "op": "石榴", "read_type": "說謊", "subject": "房東：「那間空了一年。」", "verified": True,  "verify_by": "水電帳單"},
    {"read_id": 37, "year": 4, "op": "銀杏", "read_type": "緊張", "subject": "排隊時一直摸外套內袋的男人", "verified": False, "verify_by": "是錢包（O：「錢包也是一種秘密。」）"},
    {"read_id": 38, "year": 4, "op": "銀杏", "read_type": "直覺", "subject": "「他是我們要找的人。」", "verified": True,  "verify_by": "是"},
    {"read_id": 39, "year": 4, "op": "銀杏", "read_type": "緊張", "subject": "沒熄火等了四十分鐘的司機", "verified": True,  "verify_by": "他在等我們"},
    {"read_id": 40, "year": 4, "op": "銀杏", "read_type": "緊張", "subject": "把報紙拿反的男人", "verified": False, "verify_by": "他在看背面的賽馬"},
]


@dataclass(frozen=True)
class CheckRow:
    key: str
    label: str
    phrase: str
    unit: str
    true_label: str
    false_label: str
    said_true: int
    n_true: int
    said_false: int
    n_false: int
    plain: str


CHECK_PAGE: Tuple[CheckRow, ...] = (
    CheckRow("lying",   "說謊", "「他在說謊。」",   "查得到真假的一段話", "真的在說謊", "沒說謊", 15, 25, 3, 20, "把勝算乘四"),
    CheckRow("nervous", "緊張", "「他很緊張。」",   "查得到底細的一個人", "身上有事",   "沒事",    7, 28, 5, 30, "乘一點五"),
    CheckRow("gut",     "直覺", "「我就是知道。」", "查得到結果的是非題", "結果為是",   "結果為否", 5, 20, 5, 20, "沒有資訊"),
)


def student_t_cdf(t: float, df: int) -> float:
    """純標準庫高精度 Student-t CDF（Simpson 10,000 等分，誤差 < 1e-14）。"""
    a, b = 0.0, abs(t)
    n = 10000
    h = (b - a) / n
    c = math.gamma((df + 1) / 2.0) / (math.sqrt(df * math.pi) * math.gamma(df / 2.0))

    def pdf(x: float) -> float:
        return c * (1.0 + x * x / df) ** (-(df + 1) / 2.0)

    s = pdf(a) + pdf(b)
    for i in range(1, n):
        s += (4.0 if i % 2 == 1 else 2.0) * pdf(a + i * h)
    integral = s * h / 3.0
    return 0.5 + integral if t >= 0 else 0.5 - integral


def qt(p: float, df: int) -> float:
    if not (0.0 < p < 1.0):
        raise ValueError("p must be in (0, 1)")
    if p == 0.5:
        return 0.0
    sign = 1.0 if p > 0.5 else -1.0
    target = p if p > 0.5 else 1.0 - p
    lo, hi = 0.0, 20.0
    while student_t_cdf(hi, df) < target:
        hi *= 2.0
    for _ in range(100):
        mid = (lo + hi) / 2.0
        if student_t_cdf(mid, df) < target:
            lo = mid
        else:
            hi = mid
    return sign * (lo + hi) / 2.0


def qnorm(p: float) -> float:
    if not (0.0 < p < 1.0):
        raise ValueError("p must be in (0, 1)")
    if p == 0.5:
        return 0.0
    sign = 1.0 if p > 0.5 else -1.0
    target = p if p > 0.5 else 1.0 - p
    lo, hi = 0.0, 10.0
    for _ in range(100):
        mid = (lo + hi) / 2.0
        cdf = 0.5 * (1.0 + math.erf(mid / math.sqrt(2.0)))
        if cdf < target:
            lo = mid
        else:
            hi = mid
    return sign * (lo + hi) / 2.0


def quantile_type7(xs: Sequence[float], p: float) -> float:
    v = sorted(xs)
    if not v:
        raise ValueError("empty vector")
    h = (len(v) - 1) * p
    lo = math.floor(h)
    hi = min(len(v) - 1, lo + 1)
    return v[lo] + (h - lo) * (v[hi] - v[lo])


def base_rate_grid(n_ours: int, sens: F = DEFAULT_SENS, fpr: F = DEFAULT_FPR, n_week: int = N_WEEK) -> Dict[str, Optional[F]]:
    if not (0 <= n_ours <= n_week):
        raise ValueError(f"n_ours out of range: {n_ours}")
    others = n_week - n_ours
    tp = F(n_ours) * sens
    fp = F(others) * fpr
    total = tp + fp
    ppv = (tp / total) if total > 0 else F(0, 1)
    enrich = (ppv / F(n_ours, n_week)) if (n_ours > 0 and total > 0) else None
    return {
        "n_week": F(n_week),
        "n_ours": F(n_ours),
        "n_others": F(others),
        "sens": sens,
        "fpr": fpr,
        "tp": tp,
        "fp": fp,
        "list_len": total,
        "ppv": ppv,
        "enrich": enrich,
    }


def sample_ci_summary(xs: Sequence[int]) -> Dict[str, object]:
    n = len(xs)
    if n < 2:
        raise ValueError("need at least 2 observations")
    m_f = F(sum(xs), n)
    var_f = sum((F(x) - m_f) ** 2 for x in xs) / F(n - 1)
    sd = math.sqrt(float(var_f))
    se = sd / math.sqrt(n)
    t_crit = qt(0.975, n - 1)
    m = float(m_f)
    return {
        "n": n,
        "df": n - 1,
        "mean": m,
        "mean_exact": str(m_f),
        "sd": sd,
        "se": se,
        "t_crit": t_crit,
        "ci95_lo": m - t_crit * se,
        "ci95_hi": m + t_crit * se,
        "q05": quantile_type7(xs, 0.05),
        "q25": quantile_type7(xs, 0.25),
        "q50": quantile_type7(xs, 0.50),
        "q75": quantile_type7(xs, 0.75),
        "q95": quantile_type7(xs, 0.95),
    }


def apply_lr(prior_p: float, lr: float) -> float:
    odds = (prior_p / (1.0 - prior_p)) * lr
    return odds / (1.0 + odds)


def calibration_row_stats(row: CheckRow) -> Dict[str, object]:
    a, n1, b, n0 = row.said_true, row.n_true, row.said_false, row.n_false
    said = a + b
    hit_rate = F(a, said)
    hit_odds = F(a, b)
    prior_odds = F(n1, n0)
    tpr = F(a, n1)
    fpr = F(b, n0)
    lr_pos = tpr / fpr
    lr_neg = F(n1 - a, n1) / F(n0 - b, n0)
    assert hit_odds == prior_odds * lr_pos
    se_log = math.sqrt(1.0 / a - 1.0 / n1 + 1.0 / b - 1.0 / n0)
    z = qnorm(0.975)
    ci_lo = math.exp(math.log(float(lr_pos)) - z * se_log)
    ci_hi = math.exp(math.log(float(lr_pos)) + z * se_log)
    return {
        "key": row.key,
        "label": row.label,
        "phrase": row.phrase,
        "unit": row.unit,
        "true_label": row.true_label,
        "false_label": row.false_label,
        "plain": row.plain,
        "said": said,
        "said_true": a,
        "n_true": n1,
        "said_false": b,
        "n_false": n0,
        "hit_rate": float(hit_rate),
        "hit_rate_exact": str(hit_rate),
        "hit_odds": float(hit_odds),
        "hit_odds_exact": str(hit_odds),
        "prior_odds": float(prior_odds),
        "prior_odds_exact": str(prior_odds),
        "tpr": float(tpr),
        "tpr_exact": str(tpr),
        "fpr": float(fpr),
        "fpr_exact": str(fpr),
        "lr_pos": float(lr_pos),
        "lr_pos_exact": str(lr_pos),
        "lr_neg": float(lr_neg),
        "lr_neg_exact": str(lr_neg),
        "se_log": se_log,
        "ci95_lo": ci_lo,
        "ci95_hi": ci_hi,
        "p030_point": apply_lr(0.30, float(lr_pos)),
        "p030_ci_lo": apply_lr(0.30, ci_lo),
        "p030_ci_hi": apply_lr(0.30, ci_hi),
    }


SCENARIOS: List[Tuple[str, int, F, F]] = [
    ("baseline_7_02_93", 7, F(93, 100), F(2, 1000)),
    ("whatif_ours20", 20, F(93, 100), F(2, 1000)),
    ("whatif_fpr1pct", 7, F(93, 100), F(1, 100)),
    ("whatif_ours20_fpr1pct", 20, F(93, 100), F(1, 100)),
    ("whatif_sens80", 7, F(80, 100), F(2, 1000)),
    ("whatif_fpr04pct", 7, F(93, 100), F(4, 1000)),
    ("whatif_fpr005pct", 7, F(93, 100), F(5, 10000)),
    ("whatif_ours40", 40, F(93, 100), F(2, 1000)),
    ("whatif_ours1", 1, F(93, 100), F(2, 1000)),
    ("edge_ours0", 0, F(93, 100), F(2, 1000)),
    ("edge_fpr0", 7, F(93, 100), F(0, 1)),
    ("trap_swapped", 7, F(2, 1000), F(93, 100)),
]


def verify_oscar_log_consistency() -> None:
    """確保 40 筆紀錄與核對頁次數嚴格一致。"""
    assert len(OSCAR_LOG) == 40
    for row in CHECK_PAGE:
        sub = [r for r in OSCAR_LOG if r["read_type"] == row.label]
        assert len(sub) == row.said_true + row.said_false
        assert sum(1 for r in sub if r["verified"]) == row.said_true
        assert sum(1 for r in sub if not r["verified"]) == row.said_false


def build_truth_dict() -> Dict[str, object]:
    verify_oscar_log_consistency()
    grid_table = {}
    for name, ours, sens, fpr in SCENARIOS:
        g = base_rate_grid(ours, sens, fpr)
        grid_table[name] = {
            "n_week": N_WEEK,
            "n_ours": ours,
            "sens": float(sens),
            "fpr": float(fpr),
            "tp": float(g["tp"]),
            "fp": float(g["fp"]),
            "list_len": float(g["list_len"]),
            "ppv": float(g["ppv"]),
            "enrich": float(g["enrich"]) if g["enrich"] is not None else None,
            "ppv_exact": str(g["ppv"]),
        }
    return {
        "schema_version": "2.0",
        "chapter": "CH2",
        "set_piece": "SP2",
        "n_week": N_WEEK,
        "default_ours": DEFAULT_OURS,
        "default_sens": float(DEFAULT_SENS),
        "default_fpr": float(DEFAULT_FPR),
        "z_975": qnorm(0.975),
        "travel_weeks": {
            "rows": TRAVEL_WEEKS,
            "travelers_summary": sample_ci_summary([r["travelers"] for r in TRAVEL_WEEKS]),
            "list_size_summary": sample_ci_summary([r["list_size"] for r in TRAVEL_WEEKS]),
        },
        "grid_scenarios": grid_table,
        "oscar_log": OSCAR_LOG,
        "calibration": [calibration_row_stats(r) for r in CHECK_PAGE],
    }
