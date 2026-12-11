# DEV HANDOFF V2 — 給實作者

> 狀態：WORKING_CANON（2026-12-09）。V2 方向尚未經使用者確認（見 `00_CONTROL/OPEN_QUESTIONS_V2.md` Q-T1、Q-S1）；本檔描述的是**若照目前設計實作**時需要知道的事。
> 範圍與日程見 `SCOPE_AND_BUILD_PLAN_V2.md`；本檔不重複。

## 1. 先讀哪幾份

| 你要做的 | 讀 |
|---|---|
| 任何東西 | `04_WALKTHROUGH/PLAYER_WALKTHROUGH.md`（20 分鐘知道整個遊戲） |
| 介面 | `03_SET_PIECES/INTERFACE_TOOLKIT.md`、該 SP 文件 §3（介面與操作）、`06_CONTENT/UI_COPY_GLOBAL.md` |
| 計算模組 | `02_CANON/GROUND_TRUTH_V2.md` 對應章節＋該 SP 文件 §3.10（驗證案例） |
| 對白與流程 | `05_SCRIPT/CH*.md`、`04_WALKTHROUGH/WT_*.md` 對應步驟 |
| 狀態與存檔 | `03_SET_PIECES/SYSTEMS_AND_LOOP.md` §2（旗標）、§3（評價）、§4（時間）、附錄（REPORT_LOG） |

## 2. 資料結構（建議）

```
GameState
  chapter: 1..7
  mode: FIXED | LIVE            # SYSTEMS §4：預設 FIXED
  flags: { SP1_WRONG_FIRST: bool, SP1_ROUTE: enum, SP2_TIE: CRIMSON|NAVY|SELF,
           SP3_REACHED_20K: bool, SP3_FLAGGED_LUCK: bool, SP3_VDB_SUSPICION: 0..3,
           SP4A_CAPTURE: FULL|PARTIAL, SP4A_EXIT_MARGIN: 0..2,
           SP4B_HABIT: {water:[k,n], staff:[k,n], down:[k,n]}, SP4B_CAR_DAMAGE: 0..3,
           SP5_CIRCULAR: bool, SP6A_PLAN: {...}, SP6C_DISCOVERED: bool,
           SABINE_REPLY: A|B|C, SP6E_INTERCEPT: {rescue: none|launch|sea, rolled: bool},
           RAPPORT: set<R1..R5> }
  report_log: [ {sp, grades:{A,B,C,D}, luck:{shown, p_outcome, bar[1000]}, key_choices:{...}} ]
  memo: string | null            # CH5 便條，只供 CH6 顯示（SYSTEMS 附錄）
  settings: { realtime: normal|double|off, advanced_view: bool, ... }
```

- **劇情分歧只能讀 `flags`**。`report_log` 只供行動報告、CH7 回顧、片尾，以及「回想台詞」的單句替換（SYSTEMS 附錄）。不要偷用它做分歧，否則 CH7 的回顧會和實際劇情對不上。
- 新增旗標前先改 SYSTEMS §2；劇本裡的場景暫存（如 CH4 的 `_TREND`、`_LUND`、`_WAIT`）不存檔。

## 3. 隨機與重現性

- FIXED 模式：每個 SP 的種子寫在 GT 對應章節（例：SP3 牌盒 22773／116281；SP6A 匯入 `default_rng([20261122, 98, guest_code, n, retry])`）。**同樣的操作必須得到同樣的結果**，這是課程的重現性要求，也是行動報告「千次重播」能和玩家實際那一局對得上的前提。
- LIVE 模式：真抽樣；回顧畫面標「這一局抽到了什麼」。
- SP1 的證據產生器：E2、E3 必須依 GT §3.2 的相依聯合表**成對**抽樣（見 SP1 §3.10 前的說明）；獨立抽樣會讓「兩張便宜卡問同一件事」的陷阱消失。
- 千次重播條：每個 SP 文件 §4 寫明重播的是哪個隨機來源、固定哪些玩家決定。

## 4. 劇本格式 → 引擎

| 標記 | 意思 | 實作 |
|---|---|---|
| `角色：台詞` | 通訊或對面說話 | 右螢幕逐字稿；動作段落每行 4–15 字 |
| `【場景開始】` | 場景切換、環境描述 | 不顯示；美術／音效依據 |
| `【介面】` | 介面變化 | 依 SP 文件的元件 ID 實作 |
| `【操作】` | 玩家輸入 | 選項按鈕、拖曳、數字輸入 |
| `【變體】` | 依旗標或場景暫存替換的台詞 | 條件寫在括號內 |
| `【銜接】` | 場景之間的轉場 | — |
| `【插畫格】` | 左螢幕插畫 | 對照 `07_ART_DELTA` |
| `【備註】` | 給開發者 | **不顯示** |

建議把劇本轉成資料檔（JSON／YAML／Ink／Yarn 均可），**不要**把台詞寫死在程式碼裡：Phase H 仍在修台詞。

## 5. 計算模組與驗證

| 模組 | 用在 | 數值來源 | 驗證案例 |
|---|---|---|---|
| 離散貝氏（多候選、相依證據） | SP1、SP5、SP6E | GT §3.2、§7、§8 | SP1 §3.10；GT §3.2 的組合表（例：E1+E3+E4＝0.001／0.913／0.085） |
| 資訊價值（preposterior） | SP1 | GT §3.2 | 不買 0.600、E4 0.842、E3+E4 0.910 |
| 基率／PPV | SP2 | GT §4（紅隼表） | PPV 0.482 |
| 2×2 表的 LR 與信賴區間 | SP2 | GT §5.2 | 說謊 15/25 vs 3/20 → LR 4.0 |
| 潮線牌局（EV、注碼） | SP3 | GT §5.3 | EV −3/70；種子 22773 的 24 手參考局 |
| 尾機率（Poisson-binomial）、概似比 | SP5 | GT §5.3、§7 | 0.003718；LR 24.8 |
| 常態更新＋趨勢 | SP4A | GT §6.4 | P(22:05 前到圖書室)＝0.601 |
| 分類器評估（ROC、校準） | SP4A、SP5 | GT §4、§6.4 | 投影片 S6「外部驗證」0.968＝替代模型五折 AUC |
| 前向濾波、行程時間分布 | SP4B | GT §6.3 | SP4B §3.10 |
| 規劃（匯入失敗 10%） | SP6A | GT §4.7 | 462 種配置、參考局 |
| 混合策略 | SP6E | GT §8 | 0.335；骰子 7／6／7 → 0.3475 |

- **每個模組先寫測試，用 GT 的數字當期望值**；與 GT 不符時，先懷疑程式，再回報主文件（GT 已用 Python 驗算，關鍵值建議以 R 再獨立驗算一次，見 `SCOPE_AND_BUILD_PLAN_V2.md` §3）。
- GT 標 `NEEDS_VERIFICATION` 的值（例：SP4B 雨天乘數 1.30 取自 UCI Bike Sharing）在交件前要查證來源，或在報告中寫明是假設。

## 6. 介面優先順序（垂直切片）

1. U3 通訊面板＋U5 現場時鐘（每一場戲都要）
2. X1 月台示意圖＋U1 機率條＋U2 證據卡（SP1）
3. 真即時／微即時的倒數按鈕（SYSTEMS §4）
4. U9 行動報告卡（每章一張任務摘要，SYSTEMS §3.1b）
5. 迷你藍廳：喊注按鈕＋X5 懷疑表（只用表情與細線）

最高風險元件（設計審查 §D）：U4 提詞器（詞塊拼句與搭檔改寫）、U6 路網地圖與追兵動畫、X4 牌追蹤器。這三個都不在垂直切片內。

## 7. 驗收（「這仍然是這款遊戲」）

照 `SCOPE_AND_BUILD_PLAN_V2.md` §5 的八條底線逐條勾。最容易在實作時偷偷失去的兩條：
- **統計結果改變前線發生的事**：計算結果必須在一兩分鐘內反映在奧斯卡的行動或台詞上，不能只更新一個數字。
- **沒有 Game Over**：任何失敗都要接到補救段落（各 WT 分冊第 3 節有完整清單）。
