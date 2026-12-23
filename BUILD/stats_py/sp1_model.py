"""SP1《月台上的三個人》精確統計模型（S-01 相依聯合表，全案唯一基準）。

所有計算以 fractions.Fraction 進行，僅在輸出時轉成 float。
規格來源：BUILD/contracts/BUILD_SPEC.md §2、§3.3（6B 時間帳）、V2 SP1 §3.6/§4（評價規則）。

本模組為純函式，不做任何 I/O；generate_truth.py 負責輸出 JSON / CSV。
"""
from __future__ import annotations

from dataclasses import dataclass, field
from fractions import Fraction as F
import random
from itertools import product
from typing import Dict, Iterable, List, Mapping, Optional, Sequence, Tuple

# ---------------------------------------------------------------------------
# 1. 月台模型參數
# ---------------------------------------------------------------------------

CANDIDATES: Tuple[str, ...] = ("A", "B", "C")
CANDIDATE_DESC = {"A": "帽子（銀行職員）", "B": "綠圍巾（賭場發牌員，真實信差）", "C": "灰風衣（酒保）"}
GT_COURIER = "B"
PRIOR: Dict[str, F] = {c: F(1, 3) for c in CANDIDATES}
EVIDENCE_IDS: Tuple[str, ...] = ("E1", "E2", "E3", "E4")


@dataclass(frozen=True)
class Evidence:
    ev_id: str
    label: str
    source: str
    cost_s: int
    p_courier: F
    p_not_courier: F
    obs: Tuple[int, int, int]  # 對 (A, B, C) 的固定劇本觀測
    group: Optional[str] = None


EVIDENCE: Dict[str, Evidence] = {
    "E1": Evidence("E1", "內袋", "OSCAR", 0, F(1, 2), F(1, 4), (0, 0, 1)),
    "E2": Evidence("E2", "港區閘口攝影機", "MILO", 60, F(9, 10), F(2, 5), (0, 1, 1), "EMPLOY"),
    "E3": Evidence("E3", "軟底黑鞋", "OSCAR", 60, F(9, 10), F(3, 10), (0, 1, 1), "EMPLOY"),
    "E4": Evidence("E4", "丟籌碼", "OSCAR", 90, F(17, 20), F(3, 20), (0, 1, 0)),
}

# E2 & E3 相依聯合表：(o2, o3) -> (P(o2,o3 | 信差), P(o2,o3 | 非信差))
JOINT_E2_E3: Dict[Tuple[int, int], Tuple[F, F]] = {
    (1, 1): (F(22, 25), F(7, 25)),   # 0.88 / 0.28
    (1, 0): (F(1, 50), F(3, 25)),    # 0.02 / 0.12
    (0, 1): (F(1, 50), F(1, 50)),    # 0.02 / 0.02
    (0, 0): (F(2, 25), F(29, 50)),   # 0.08 / 0.58
}

MODELS = ("dependent", "independent", "fully_dependent")

DEADLINE_S = 210          # 22:03:30（以 22:00:00 為 0）
THINK_SCALE = F(1, 10)    # 玩家思考時現場時鐘 1/10 流速


# ---------------------------------------------------------------------------
# 2. 輸入驗證與鍵值
# ---------------------------------------------------------------------------

def normalize_evidence(acquired: Iterable[str]) -> frozenset:
    """驗證並正規化證據集合。非法輸入一律丟 ValueError / TypeError。"""
    if isinstance(acquired, (str, bytes)):
        raise TypeError("acquired 必須是證據代號的集合，不可為單一字串")
    try:
        items = list(acquired)
    except TypeError as exc:  # pragma: no cover - 防呆訊息
        raise TypeError("acquired 必須可迭代") from exc
    for e in items:
        if not isinstance(e, str):
            raise TypeError(f"證據代號必須為字串：{e!r}")
        if e not in EVIDENCE:
            raise ValueError(f"未知證據代號：{e!r}")
    if len(set(items)) != len(items):
        raise ValueError(f"證據重複：{items}")
    return frozenset(items)


def evidence_key(acquired: Iterable[str]) -> str:
    s = normalize_evidence(acquired)
    if not s:
        return "NONE"
    return "+".join(e for e in EVIDENCE_IDS if e in s)


def parse_key(key: str) -> frozenset:
    if not isinstance(key, str):
        raise TypeError("key 必須為字串")
    if key == "NONE":
        return frozenset()
    return normalize_evidence(key.split("+"))


def _check_candidate(c: str) -> None:
    if c not in CANDIDATES:
        raise ValueError(f"未知候選人：{c!r}")


def _check_model(model: str) -> None:
    if model not in MODELS:
        raise ValueError(f"未知模型：{model!r}（可用 {MODELS}）")


# ---------------------------------------------------------------------------
# 3. 概似與後驗
# ---------------------------------------------------------------------------

def _unit_prob(ev_id: str, o: int, is_courier: bool) -> F:
    ev = EVIDENCE[ev_id]
    p = ev.p_courier if is_courier else ev.p_not_courier
    return p if o == 1 else 1 - p


def _joint_prob(o2: int, o3: int, is_courier: bool) -> F:
    pc, pn = JOINT_E2_E3[(o2, o3)]
    return pc if is_courier else pn


def _units(acquired: frozenset, model: str) -> List[str]:
    """把證據集合轉成計算單元。'E23' 表示用相依聯合表的成對單元。"""
    units: List[str] = []
    both = "E2" in acquired and "E3" in acquired
    for e in EVIDENCE_IDS:
        if e not in acquired:
            continue
        if both and e in ("E2", "E3"):
            if model == "dependent":
                if e == "E2":
                    units.append("E23")
                continue
            if model == "fully_dependent":
                if e == "E2":
                    units.append("E2")  # E3 完全相依 → 不提供新資訊
                continue
        units.append(e)
    return units


def _unit_outcomes(unit: str):
    return list(JOINT_E2_E3.keys()) if unit == "E23" else [0, 1]


def _unit_term(unit: str, outcome, is_courier: bool) -> F:
    if unit == "E23":
        return _joint_prob(outcome[0], outcome[1], is_courier)
    return _unit_prob(unit, outcome, is_courier)


def _script_outcome(unit: str, x_index: int):
    if unit == "E23":
        return (EVIDENCE["E2"].obs[x_index], EVIDENCE["E3"].obs[x_index])
    return EVIDENCE[unit].obs[x_index]


def likelihood(courier: str, acquired: Iterable[str], model: str = "dependent") -> F:
    """P(固定劇本觀測 | courier)。候選人之間條件獨立。"""
    _check_candidate(courier)
    _check_model(model)
    acq = normalize_evidence(acquired)
    L = F(1)
    for unit in _units(acq, model):
        for i, x in enumerate(CANDIDATES):
            L *= _unit_term(unit, _script_outcome(unit, i), x == courier)
    return L


def posterior(acquired: Iterable[str], excluded: Optional[Iterable[str]] = None,
              model: str = "dependent") -> Dict[str, F]:
    """多候選貝氏後驗。excluded 為 6B 已排除（確認非信差）的候選人。

    回傳只含剩餘候選人的 dict（Fraction），總和恰為 1。
    """
    _check_model(model)
    acq = normalize_evidence(acquired)
    excl = set()
    if excluded is not None:
        if isinstance(excluded, str):
            excluded = [excluded]
        for c in excluded:
            _check_candidate(c)
            excl.add(c)
    remaining = [c for c in CANDIDATES if c not in excl]
    if not remaining:
        raise ValueError("不可排除全部候選人")
    unnorm = {c: PRIOR[c] * likelihood(c, acq, model) for c in remaining}
    total = sum(unnorm.values())
    return {c: v / total for c, v in unnorm.items()}


def argmax_candidate(post: Mapping[str, F]) -> str:
    best = max(post.values())
    winners = [c for c in CANDIDATES if c in post and post[c] == best]
    if len(winners) != 1:
        raise ValueError(f"後驗最大值平手：{winners}")
    return winners[0]


def odds_lr(ev_id: str, o: int) -> F:
    """單卡對單一候選人的概似比（進階檢視）。"""
    if ev_id not in EVIDENCE:
        raise ValueError(f"未知證據代號：{ev_id!r}")
    if o not in (0, 1):
        raise ValueError("觀測必須為 0 或 1")
    return _unit_prob(ev_id, o, True) / _unit_prob(ev_id, o, False)


# ---------------------------------------------------------------------------
# 4. 事前期望命中率（給定 E1 已觀測，精確枚舉所有可能觀測）
# ---------------------------------------------------------------------------

def prior_expected_hit_rate(purchased: Iterable[str], model: str = "dependent") -> F:
    """在 E1=(0,0,1) 已觀測下，買下 purchased（不含 E1）後、依後驗最大者指定的事前命中率。"""
    _check_model(model)
    buy = normalize_evidence(purchased)
    if "E1" in buy:
        raise ValueError("E1 已自動套用，不可列入購買清單")
    base = posterior({"E1"}, model=model)  # π
    units = _units(buy, model)
    outcome_lists = [_unit_outcomes(u) for u in units]
    if not units:
        return max(base.values())
    hit = F(0)
    # 每位候選人一組各單元的觀測
    per_cand = list(product(*outcome_lists))
    for assign in product(per_cand, repeat=len(CANDIDATES)):
        best = F(0)
        for c in CANDIDATES:
            p = base[c]
            for xi, x in enumerate(CANDIDATES):
                for ui, u in enumerate(units):
                    p *= _unit_term(u, assign[xi][ui], x == c)
            if p > best:
                best = p
        hit += best
    return hit


# ---------------------------------------------------------------------------
# 5. 月台時鐘（成本與截止）
# ---------------------------------------------------------------------------

def can_request(ev_id: str, clock_s, acquired: Iterable[str] = ()) -> bool:
    """clock_s + cost_s <= 210 且尚未取得。E1 為自動套用不可請求。"""
    if ev_id not in EVIDENCE or ev_id == "E1":
        raise ValueError(f"不可請求的證據：{ev_id!r}")
    clock = F(clock_s)
    if clock < 0:
        raise ValueError("clock_s 不可為負")
    if ev_id in normalize_evidence(acquired):
        return False
    return clock + EVIDENCE[ev_id].cost_s <= DEADLINE_S


def simulate_platform_clock(steps: Sequence[Tuple[str, object]], think_scale: F = THINK_SCALE):
    """steps: ("think", 真實秒數) 或 ("request", "E2")。回傳 (clock_s, acquired)。

    非法請求（超過截止或重複）丟 ValueError。
    """
    clock = F(0)
    acquired = {"E1"}
    for kind, arg in steps:
        if kind == "think":
            sec = F(arg)
            if sec < 0:
                raise ValueError("思考秒數不可為負")
            clock += sec * think_scale
        elif kind == "request":
            if not can_request(arg, clock, acquired):
                raise ValueError(f"{arg} 在 clock={float(clock)} 時不可請求")
            clock += EVIDENCE[arg].cost_s
            acquired.add(arg)
        else:
            raise ValueError(f"未知步驟：{kind!r}")
    return clock, frozenset(acquired)


def clock_label(clock_s) -> str:
    total = F(clock_s)
    whole = int(total)  # 向下取整到秒
    h, m, s = 22, whole // 60, whole % 60
    return f"{h:02d}:{m:02d}:{s:02d}"


# ---------------------------------------------------------------------------
# 6. 6B 40 秒真即時補救時間帳（BUILD_SPEC §3.3 修正 F4）
# ---------------------------------------------------------------------------

REMEDY_CHIP_S = 6
REMEDY_PICK_S = 6
REMEDY_PROBE_S = 4
REMEDY_AUTO_AT_S = 10
REMEDY_ACTION_MIN_S = 12  # 玩家動作需剩餘 >= 12s（保證後續接管零溢出）


@dataclass
class RemedyResult:
    got_plaque: bool
    by: str                       # "player" | "oscar"
    end_remaining: F
    acquired: frozenset
    excluded: Tuple[str, ...]
    log: List[Tuple[F, str]] = field(default_factory=list)
    second_wrong: bool = False


def remedy_run(acquired: Iterable[str], first_wrong: str,
               plan: Sequence[Tuple[object, str, Optional[str]]] = (),
               total_s=40) -> RemedyResult:
    """模擬 6B 補救。plan: [(開始時的剩餘秒數, "chip"|"pick", 對象或 None)]，剩餘秒數需遞減。

    規則：
      - 玩家動作只能在剩餘 >= 12s 且無進行中動作時開始；chip 需 E4 未取得。
      - chip 6s：套用 E4（只剩兩人時 B 看、另一人沒看）。
      - pick 6s：選中 B → 取得；選錯 → 排除該人，奧斯卡立即接管。
      - 剩 10s 若尚未取得且無進行中動作 → 奧斯卡接管。
      - 接管：下手 B 6s；若未取得 E4、仍剩兩人且剩餘 >= 10s，先 4s 速探。
    """
    acq = set(normalize_evidence(acquired))
    if "E1" not in acq:
        raise ValueError("補救前必須已套用 E1")
    _check_candidate(first_wrong)
    if first_wrong == GT_COURIER:
        raise ValueError("first_wrong 不可為真實信差")
    total = F(total_s)
    if total < 2 * REMEDY_AUTO_AT_S:
        raise ValueError("補救總時間過短")
    excluded = [first_wrong]
    remaining = total
    log: List[Tuple[F, str]] = [(remaining, f"exclude:{first_wrong}")]
    last_start = None
    for at, action, target in plan:
        at = F(at)
        if last_start is not None and at > last_start:
            raise ValueError("plan 的剩餘秒數必須遞減")
        if at > remaining:
            raise ValueError(f"動作開始時剩餘 {float(at)}s 早於前一動作結束（{float(remaining)}s）")
        if remaining <= REMEDY_AUTO_AT_S or at <= REMEDY_AUTO_AT_S:
            break  # 自動接管在此之前已觸發，後續玩家動作無效
        if at < REMEDY_ACTION_MIN_S:
            raise ValueError(f"剩餘 {float(at)}s < {REMEDY_ACTION_MIN_S}s，玩家動作已停用")
        last_start = at
        remaining = at
        if action == "chip":
            if "E4" in acq:
                raise ValueError("E4 已取得，車門口丟籌碼不可用")
            remaining -= REMEDY_CHIP_S
            acq.add("E4")
            log.append((remaining, "chip:B_looked"))
        elif action == "pick":
            _check_candidate(target)
            if target in excluded:
                raise ValueError(f"{target} 已被排除")
            remaining -= REMEDY_PICK_S
            if target == GT_COURIER:
                log.append((remaining, "pick:B:success"))
                return RemedyResult(True, "player", remaining, frozenset(acq), tuple(excluded), log)
            excluded.append(target)
            log.append((remaining, f"pick:{target}:wrong"))
            return _oscar_takeover(acq, excluded, remaining, log, second_wrong=True)
        else:
            raise ValueError(f"未知補救動作：{action!r}")
    if remaining > REMEDY_AUTO_AT_S:
        remaining = F(REMEDY_AUTO_AT_S)
    log.append((remaining, "auto_takeover"))
    return _oscar_takeover(acq, excluded, remaining, log, second_wrong=False)


def _oscar_takeover(acq, excluded, remaining, log, second_wrong) -> RemedyResult:
    two_left = len([c for c in CANDIDATES if c not in excluded]) == 2
    if "E4" not in acq and two_left and remaining >= REMEDY_AUTO_AT_S:
        remaining -= REMEDY_PROBE_S
        acq.add("E4")
        log.append((remaining, "oscar_probe:B_looked"))
    remaining -= REMEDY_PICK_S
    log.append((remaining, "oscar_pick:B:success"))
    if remaining < 0:
        raise AssertionError("時間帳溢出")  # pragma: no cover - 由測試保證不會發生
    return RemedyResult(True, "oscar", remaining, frozenset(acq), tuple(excluded), log, second_wrong)


# ---------------------------------------------------------------------------
# 7. 出站反跟監：逐段概似比更新
# ---------------------------------------------------------------------------

EXIT_P0 = F(1, 4)
EXIT_THRESHOLD = F(1, 2)
# 由 V1 M1 表 B 類別比例：被跟 N.40 S.30 R.20 C.10；未被跟 N.70 S.22 R.06 C.02
EXIT_CLASS_PROBS = {
    "N": (F(2, 5), F(7, 10)),
    "S": (F(3, 10), F(11, 50)),
    "R": (F(1, 5), F(3, 50)),
    "C": (F(1, 10), F(1, 50)),
}
EXIT_LR: Dict[str, F] = {k: a / b for k, (a, b) in EXIT_CLASS_PROBS.items()}
EXIT_CLASS_LABEL = {"N": "無異常", "S": "單次可疑", "R": "重複目擊", "C": "配合動作"}

# 回報卡可接受的歸類（其他類別 → 彈回、機率不變）
REPORT_CARDS = {
    "seg1_bigman_two_cams": {"accept": ("R", "S"), "standard": "R"},
    "arcade_empty": {"accept": ("N",), "standard": "N"},
    "corridor_empty": {"accept": ("N",), "standard": "N"},
    "customs_bigman_again": {"accept": ("R",), "standard": "R"},
    "nobody_followed_off_tram": {"accept": ("N",), "standard": "N"},
}

EXIT_SEQUENCES = {
    "arcade_R": ("R", "N", "N"),
    "harbor_R": ("R", "R", "N", "N", "N"),
    "arcade_S": ("S", "N", "N"),
    "harbor_S": ("S", "R", "N", "N", "N"),
}


def follow_update(p0, classes: Sequence[str]) -> List[F]:
    p0 = F(p0)
    if not (0 < p0 < 1):
        raise ValueError("p0 必須在 (0, 1) 之間")
    if isinstance(classes, str):
        raise TypeError("classes 必須是類別序列")
    odds = p0 / (1 - p0)
    out: List[F] = []
    for cls in classes:
        if cls not in EXIT_LR:
            raise ValueError(f"未知出站類別：{cls!r}")
        odds *= EXIT_LR[cls]
        out.append(odds / (1 + odds))
    return out


def try_classify(p, card_id: str, cls: str) -> Tuple[bool, F]:
    """嘗試把回報卡歸類。不接受的類別 → (False, 原機率)（卡片彈回）。"""
    p = F(p)
    if card_id not in REPORT_CARDS:
        raise ValueError(f"未知回報卡：{card_id!r}")
    if cls not in EXIT_LR:
        raise ValueError(f"未知出站類別：{cls!r}")
    if cls not in REPORT_CARDS[card_id]["accept"]:
        return False, p
    return True, follow_update(p, [cls])[-1]


# ---------------------------------------------------------------------------
# 8. 口語化與評價（V2 SP1 §4，奧斯卡 C 句依 BUILD_SPEC §3.5）
# ---------------------------------------------------------------------------

def speak_prob(p) -> str:
    p = F(p)
    if not (0 <= p <= 1):
        raise ValueError("機率必須在 [0, 1]")
    if p >= F(85, 100):
        return "九成"
    n = int((p * 10 + F(1, 2)))  # 四捨五入到最接近的成
    digits = "零一二三四五六七八九"
    if n == 0:
        return "不到一成"
    return ("兩" if n == 2 else digits[n]) + "成"


SUMMARY_LINES = {
    "A": "柯倫小姐，提奧多要是知道妳今晚這麼準，一定會嫉妒。",
    "B": "柯倫小姐，我們第一次合作就平安收工，已經很好了。",
    "C": "籌碼牌拿到了，我也平安回來了，其他的下次再一起檢討吧。",
}


@dataclass
class RunState:
    acquired: frozenset                    # 指定當下已取得（含 E1）
    designation: Optional[str]             # 玩家指定；None = 逾時由奧斯卡選
    remedy_by: Optional[str] = None        # None（未進補救）| "player" | "oscar"
    seg1_class: str = "R"                  # "R" | "S"
    route_choice: str = "arcade"           # "arcade" | "harbor" | "oscar"


def grade(state: RunState) -> Dict[str, object]:
    acq = normalize_evidence(state.acquired)
    if "E1" not in acq:
        raise ValueError("acquired 必須含 E1")
    if state.designation is not None:
        _check_candidate(state.designation)
    if state.seg1_class not in ("R", "S"):
        raise ValueError("seg1_class 只能是 R 或 S")
    if state.route_choice not in ("arcade", "harbor", "oscar"):
        raise ValueError("route_choice 非法")
    post = posterior(acq)
    top = argmax_candidate(post)
    first_correct = state.designation == GT_COURIER
    if not first_correct and state.remedy_by not in ("player", "oscar"):
        raise ValueError("指定錯誤或逾時時必須提供 remedy_by")
    route = "arcade" if state.route_choice == "arcade" else "harbor"
    oscar_did_platform = state.designation is None or state.remedy_by == "oscar"

    # 行動結果
    remedies = (0 if first_correct else 1) + (1 if route == "harbor" else 0)
    if oscar_did_platform or remedies >= 2:
        outcome = "C"
    elif remedies == 1:
        outcome = "B"
    else:
        outcome = "A"

    # 判斷品質
    p_exit = follow_update(EXIT_P0, [state.seg1_class])[-1]
    if state.designation is None:
        platform_item = "timeout"
    elif state.designation != top:
        platform_item = "not_top"
    elif post[top] < F(85, 100):
        platform_item = "top_weak"
    else:
        platform_item = "ok"
    if state.route_choice == "oscar":
        exit_ok = False
    else:
        exit_ok = (route == "arcade") == (p_exit >= EXIT_THRESHOLD)
    if platform_item == "not_top":
        judgment = "C"
    else:
        misses = (platform_item != "ok") + (not exit_ok)
        judgment = "ABC"[misses]

    # 分析品質
    a_misses = (("E2" in acq and "E3" in acq)) + (state.seg1_class != "R")
    analysis = "ABC"[a_misses]

    # 奧斯卡評語：三欄眾數，平手取低
    grades = [outcome, judgment, analysis]
    counts = {g: grades.count(g) for g in "ABC"}
    best_n = max(counts.values())
    overall = max(g for g in "ABC" if counts[g] == best_n)  # 'C' > 'B' > 'A' 字母序 = 取低
    # v2.1 防呆：判斷品質 C 時綜合上限為 B（路徑④ 幸運不得拿 A）
    if judgment == "C" and overall == "A":
        overall = "B"

    # 條件式運氣條（事前比較）
    luck = None
    if state.designation is not None:
        p_des = post[state.designation]
        if first_correct and state.designation != top:
            luck = {"kind": "lucky", "per_1000": int(p_des * 1000 + F(1, 2))}
        elif (not first_correct) and state.designation == top:
            luck = {"kind": "unlucky", "per_1000": int(p_des * 1000 + F(1, 2))}

    final_follow = follow_update(EXIT_P0, EXIT_SEQUENCES[f"{route}_{state.seg1_class}"])[-1]
    return {
        "outcome": outcome,
        "judgment": judgment,
        "analysis": analysis,
        "overall": overall,
        "summary_line": SUMMARY_LINES[overall],
        "platform_item": platform_item,
        "exit_ok": exit_ok,
        "route": route,
        "final_follow": final_follow,
        "luck": luck,
        "strategy_key": evidence_key(acq),
    }


# ---------------------------------------------------------------------------
# 9. v2.1 熱身資料集 tram_log（90 天 7 號電車準點紀錄，BUILD_SPEC §3.1）
# ---------------------------------------------------------------------------

TRAM_SEED = 20261119
TRAM_DAYS = 90
TRAM_LATE_MIN = F(2)        # delay_min >= 2 分鐘視為誤點
TRAM_LATE_COUNT = 2         # 薇拉台詞：「過去九十天只晚過兩次」


def tram_log(seed: int = TRAM_SEED) -> List[Tuple[int, F]]:
    """確定性合成 90 列 (day, delay_min)；delay 以 0.1 分鐘為單位（Fraction 精確）。

    只使用 random.Random(seed).random()（CPython 跨版本穩定的 Mersenne Twister 輸出）。
    前兩次抽樣決定 2 個誤點日（2.1–4.8 分），其餘 88 天落在 0.0–1.8 分。
    """
    rng = random.Random(seed)
    late_days: List[int] = []
    while len(late_days) < TRAM_LATE_COUNT:
        d = 1 + int(rng.random() * TRAM_DAYS)
        if d not in late_days:
            late_days.append(d)
    rows: List[Tuple[int, F]] = []
    for day in range(1, TRAM_DAYS + 1):
        u = rng.random()
        if day in late_days:
            tenths = 21 + int(u * 28)          # 2.1 – 4.8
        else:
            tenths = int((u ** 2.2) * 19)      # 0.0 – 1.8（多數貼近 0）
        rows.append((day, F(tenths, 10)))
    return rows


def tram_summary(rows: Sequence[Tuple[int, F]]) -> Dict[str, F]:
    if not rows:
        raise ValueError("tram_log 不可為空")
    delays = [d for _, d in rows]
    if any(d < 0 for d in delays):
        raise ValueError("delay_min 必須 >= 0")
    late = [day for day, d in rows if d >= TRAM_LATE_MIN]
    n = len(rows)
    out: Dict[str, F] = {
        "n": F(n),
        "late_count": F(len(late)),
        "ontime_rate": F(n - len(late), n),
        "max_delay": max(delays),
        "mean_delay": sum(delays, F(0)) / n,
    }
    for i, day in enumerate(late, start=1):
        out[f"late_day_{i}"] = F(day)
    return out


# ---------------------------------------------------------------------------
# 10. v2.1 R 實作 2 用的「每位候選人權重向量」（相對勝算向量）
#     post ∝ prior × lr_vec；E2+E3 同時取得時必須改用 joint_employ（相依查表）
# ---------------------------------------------------------------------------

R_VECTOR_NAMES = {"E1": "lr_pocket", "E2": "lr_gate", "E3": "lr_shoes", "E4": "lr_chip"}


def lr_vector(ev_id: str) -> Tuple[F, F, F]:
    """候選人 X 為信差的權重 = P(o_X | 信差) / P(o_X | 非信差)（其他人的共同因子約掉）。"""
    if ev_id not in EVIDENCE:
        raise ValueError(f"未知證據：{ev_id!r}")
    return tuple(odds_lr(ev_id, EVIDENCE[ev_id].obs[i]) for i in range(3))  # type: ignore[return-value]


def joint_employ_vector() -> Tuple[F, F, F]:
    """E2、E3 聯合表下的權重向量：P(o2,o3 | 信差) / P(o2,o3 | 非信差)。"""
    out = []
    for i in range(3):
        o2, o3 = EVIDENCE["E2"].obs[i], EVIDENCE["E3"].obs[i]
        pc, pn = JOINT_E2_E3[(o2, o3)]
        out.append(pc / pn)
    return tuple(out)  # type: ignore[return-value]


def vector_posterior(acquired: Iterable[str], model: str = "dependent") -> Dict[str, F]:
    """以 R 實作的向量運算重現後驗：prior × Π 權重向量 → 正規化（供交叉驗證 posterior()）。"""
    acq = normalize_evidence(acquired)
    _check_model(model)
    w = [PRIOR[c] for c in CANDIDATES]
    use_joint = model == "dependent" and "E2" in acq and "E3" in acq
    for e in EVIDENCE_IDS:
        if e not in acq:
            continue
        if use_joint and e in ("E2", "E3"):
            continue
        if model == "fully_dependent" and e == "E3" and "E2" in acq:
            continue
        w = [a * b for a, b in zip(w, lr_vector(e))]
    if use_joint:
        w = [a * b for a, b in zip(w, joint_employ_vector())]
    total = sum(w)
    return {c: w[i] / total for i, c in enumerate(CANDIDATES)}
